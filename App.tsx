
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Trophy, Zap, ShieldCheck, Play, RotateCcw } from 'lucide-react';
import { Dot, Connection } from './types';

const INITIAL_DOT_COUNT = 15;
const BASE_SPEED = 0.5;
const SPEED_INCREMENT = 0.15;
const BASE_POINTS = 100;
const SPAWN_COOLDOWN = 1500; // ms between individual spawns

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [displaySpeed, setDisplaySpeed] = useState(1);
  const [gameStarted, setGameStarted] = useState(false);
  
  // High-performance mutable refs for the engine
  const dotsRef = useRef<Dot[]>([]);
  const connectionsRef = useRef<Connection[]>([]);
  const activeDotIdRef = useRef<string | null>(null);
  const mousePosRef = useRef<{ x: number, y: number }>({ x: 0, y: 0 });
  const speedMultiplierRef = useRef<number>(1);
  const animationFrameRef = useRef<number>(0);
  
  // Spawning management
  const pendingSpawnCountRef = useRef<number>(0);
  const lastSpawnTimeRef = useRef<number>(0);

  const createDotAtEdge = useCallback(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const radius = 45 + Math.random() * 5;
    const edge = Math.floor(Math.random() * 4); // 0: Top, 1: Right, 2: Bottom, 3: Left
    
    let x = 0, y = 0;
    let vx = 0, vy = 0;
    const entrySpeed = BASE_SPEED * 0.8; // Enter slightly slower as requested

    switch (edge) {
      case 0: // Top
        x = Math.random() * width;
        y = -radius;
        vx = (Math.random() - 0.5) * entrySpeed;
        vy = entrySpeed;
        break;
      case 1: // Right
        x = width + radius;
        y = Math.random() * height;
        vx = -entrySpeed;
        vy = (Math.random() - 0.5) * entrySpeed;
        break;
      case 2: // Bottom
        x = Math.random() * width;
        y = height + radius;
        vx = (Math.random() - 0.5) * entrySpeed;
        vy = -entrySpeed;
        break;
      case 3: // Left
        x = -radius;
        y = Math.random() * height;
        vx = entrySpeed;
        vy = (Math.random() - 0.5) * entrySpeed;
        break;
    }

    return {
      id: Math.random().toString(36).substr(2, 9),
      x,
      y,
      vx,
      vy,
      radius,
      color: Math.random() > 0.5 ? '#38bdf8' : '#818cf8',
      pulse: 0,
    };
  }, []);

  const initGame = useCallback(() => {
    const dots: Dot[] = [];
    const width = window.innerWidth;
    const height = window.innerHeight;

    for (let i = 0; i < INITIAL_DOT_COUNT; i++) {
      dots.push({
        id: Math.random().toString(36).substr(2, 9),
        x: Math.random() * (width - 120) + 60,
        y: Math.random() * (height - 120) + 60,
        vx: (Math.random() - 0.5) * BASE_SPEED,
        vy: (Math.random() - 0.5) * BASE_SPEED,
        radius: 45 + Math.random() * 5,
        color: i % 2 === 0 ? '#38bdf8' : '#818cf8',
        pulse: 0,
      });
    }
    dotsRef.current = dots;
    connectionsRef.current = [];
    speedMultiplierRef.current = 1;
    pendingSpawnCountRef.current = 0;
    lastSpawnTimeRef.current = Date.now();
    setScore(0);
    setDisplaySpeed(1);
    setGameStarted(true);
  }, []);

  const update = useCallback(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const speed = speedMultiplierRef.current;
    const now = Date.now();

    // Check if we need to spawn a new dot (1 by 1)
    if (pendingSpawnCountRef.current > 0 && now - lastSpawnTimeRef.current > SPAWN_COOLDOWN) {
      dotsRef.current.push(createDotAtEdge());
      pendingSpawnCountRef.current -= 1;
      lastSpawnTimeRef.current = now;
    }

    // Update positions and handle bounces
    for (const dot of dotsRef.current) {
      dot.x += dot.vx * speed;
      dot.y += dot.vy * speed;

      // Bounce logic - only apply once they are inside the screen
      const margin = 5;
      if (dot.x + dot.radius > 0 && dot.x - dot.radius < width && dot.y + dot.radius > 0 && dot.y - dot.radius < height) {
        // Dot is at least partially on screen
        if (dot.x - dot.radius < 0 && dot.vx < 0) {
          dot.vx *= -1;
        } else if (dot.x + dot.radius > width && dot.vx > 0) {
          dot.vx *= -1;
        }

        if (dot.y - dot.radius < 0 && dot.vy < 0) {
          dot.vy *= -1;
        } else if (dot.y + dot.radius > height && dot.vy > 0) {
          dot.vy *= -1;
        }
      }
    }
  }, [createDotAtEdge]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw active dragging line
    if (activeDotIdRef.current) {
      const startDot = dotsRef.current.find(d => d.id === activeDotIdRef.current);
      if (startDot) {
        ctx.beginPath();
        ctx.moveTo(startDot.x, startDot.y);
        ctx.lineTo(mousePosRef.current.x, mousePosRef.current.y);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 5;
        ctx.setLineDash([12, 12]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Draw temporary connection feedback line
    const now = Date.now();
    connectionsRef.current = connectionsRef.current.filter(c => now - c.timestamp < 300);
    connectionsRef.current.forEach(conn => {
      const from = dotsRef.current.find(d => d.id === conn.fromId);
      const to = dotsRef.current.find(d => d.id === conn.toId);
      if (from && to) {
        const alpha = 1 - (now - conn.timestamp) / 300;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 12;
        ctx.stroke();
      }
    });

    // Draw large dots
    for (const dot of dotsRef.current) {
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
      
      const gradient = ctx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, dot.radius);
      gradient.addColorStop(0, dot.color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      
      ctx.fillStyle = gradient;
      ctx.fill();

      // Solid inner core
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Drag selection glow
      if (activeDotIdRef.current === dot.id) {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius + 12, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
  }, []);

  const gameLoop = useCallback(() => {
    update();
    draw();
    animationFrameRef.current = requestAnimationFrame(gameLoop);
  }, [update, draw]);

  useEffect(() => {
    if (gameStarted) {
      animationFrameRef.current = requestAnimationFrame(gameLoop);
    }
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [gameStarted, gameLoop]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const clickedDot = dotsRef.current.find(dot => {
      const dx = dot.x - x;
      const dy = dot.y - y;
      return Math.sqrt(dx * dx + dy * dy) < dot.radius;
    });

    if (clickedDot) {
      activeDotIdRef.current = clickedDot.id;
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    mousePosRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!activeDotIdRef.current) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const targetDot = dotsRef.current.find(dot => {
      if (dot.id === activeDotIdRef.current) return false;
      const dx = dot.x - x;
      const dy = dot.y - y;
      return Math.sqrt(dx * dx + dy * dy) < dot.radius;
    });

    if (targetDot) {
      // Connect!
      connectionsRef.current.push({
        fromId: activeDotIdRef.current!,
        toId: targetDot.id,
        timestamp: Date.now(),
      });

      // Update state
      const currentSpeed = speedMultiplierRef.current;
      const points = Math.floor(BASE_POINTS * currentSpeed);
      const nextSpeed = currentSpeed + SPEED_INCREMENT;
      
      setScore(s => s + points);
      setDisplaySpeed(nextSpeed);
      speedMultiplierRef.current = nextSpeed;

      // Remove the connected dots and mark them for slow edge spawning
      const id1 = activeDotIdRef.current;
      const id2 = targetDot.id;
      dotsRef.current = dotsRef.current.filter(d => d.id !== id1 && d.id !== id2);
      pendingSpawnCountRef.current += 2;
    }

    activeDotIdRef.current = null;
  };

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 select-none">
      {/* Background Graphic */}
      <div 
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=2070&auto=format&fit=crop')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      />

      {/* Bold Background Text - High visibility */}
      <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none z-0">
        <h1 className="text-[16vw] font-black uppercase leading-[0.75] text-center whitespace-nowrap -rotate-6 transform text-white opacity-[0.55] drop-shadow-[0_0_40px_rgba(255,255,255,0.3)] tracking-tighter">
          Privacy and
        </h1>
        <h1 className="text-[16vw] font-black uppercase leading-[0.75] text-center whitespace-nowrap -rotate-6 transform text-white opacity-[0.55] drop-shadow-[0_0_40px_rgba(255,255,255,0.3)] tracking-tighter">
          Compliance
        </h1>
      </div>

      {/* Game Layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-10 cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      />

      {/* HUD Overlay */}
      {gameStarted && (
        <div className="absolute top-8 left-8 right-8 flex justify-between items-start z-20 pointer-events-none">
          <div className="bg-slate-900/95 border-4 border-slate-700 p-5 rounded-[2rem] shadow-2xl flex items-center space-x-5 backdrop-blur-md">
            <Trophy className="text-blue-400 w-12 h-12" />
            <div>
              <p className="text-slate-500 text-xs font-black uppercase tracking-widest">Compliance Score</p>
              <p className="text-5xl font-mono font-black text-white">{score}</p>
            </div>
          </div>

          <div className="bg-slate-900/95 border-4 border-slate-700 p-5 rounded-[2rem] shadow-2xl flex items-center space-x-5 backdrop-blur-md">
            <Zap className="text-amber-400 w-12 h-12" />
            <div>
              <p className="text-slate-500 text-xs font-black uppercase tracking-widest">System Load</p>
              <p className="text-5xl font-mono font-black text-white">{displaySpeed.toFixed(1)}x</p>
            </div>
          </div>
        </div>
      )}

      {/* Entry Screen */}
      {!gameStarted && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-2xl p-4">
          <div className="max-w-xl w-full bg-slate-900 border-8 border-slate-800 rounded-[4rem] p-16 shadow-[0_0_100px_rgba(0,0,0,0.8)]">
            <div className="mb-12 flex justify-center">
              <ShieldCheck className="w-32 h-32 text-indigo-500 drop-shadow-[0_0_20px_rgba(99,102,241,0.5)]" />
            </div>
            <h2 className="text-6xl font-black text-white mb-6 text-center tracking-tight">PRIVACY CONNECT</h2>
            <p className="text-slate-400 mb-12 text-center text-2xl font-semibold leading-relaxed">
              Link orbiting data nodes to secure the network. System velocity scales with compliance efficiency.
            </p>
            <button
              onClick={initGame}
              className="w-full flex items-center justify-center px-10 py-8 font-black text-white text-3xl bg-indigo-600 rounded-[2.5rem] hover:bg-indigo-500 transition-all active:scale-95 shadow-[0_12px_0_rgb(49,46,129)] active:shadow-none"
            >
              <Play className="w-10 h-10 mr-4 fill-current" />
              START SYNC
            </button>
          </div>
        </div>
      )}

      {/* Reset Tool */}
      <div className="absolute bottom-10 right-10 z-20">
        <button
          onClick={initGame}
          className="bg-slate-800 border-4 border-slate-600 text-white p-6 rounded-full hover:bg-slate-700 transition-all active:scale-90 shadow-[0_0_40px_rgba(0,0,0,0.5)]"
          title="Force System Reboot"
        >
          <RotateCcw className="w-10 h-10" />
        </button>
      </div>
    </div>
  );
};

export default App;
