
export interface Dot {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  pulse: number;
}

export interface Connection {
  fromId: string;
  toId: string;
  timestamp: number;
}

export interface GameState {
  score: number;
  speedMultiplier: number;
  basePoints: number;
  isGameOver: boolean;
}
