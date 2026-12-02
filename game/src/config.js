// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 430,
  damping: 4.2,
  invulnerableSeconds: 2.0,
  collectRadius: 30,
};

export const LIVES = 3;

/** One wave's quota of sun-motes: fill it to clear the wave. */
export function waveQuota(wave) {
  return 8 + wave * 4;
}

export const MOTE = {
  radius: 11,
  fallSpeed: 70,
  fallSpeedPerWave: 9,
  sway: 46,
  interval: 0.55,
  intervalScale: 0.93,
  minInterval: 0.22,
  points: 10,
};

export const SHARD = {
  radius: 15,
  fallSpeed: 130,
  fallSpeedPerWave: 16,
  interval: 1.15,
  intervalScale: 0.9,
  minInterval: 0.42,
  chaserFromWave: 3,
  chaserSpeed: 165,
  splitterFromWave: 5,
};

export const POWERUP = {
  radius: 15,
  fallSpeed: 80,
  intervalSeconds: 17,
  magnetRadius: 230,
  magnetSeconds: 8,
  shieldSeconds: 10,
  slowSeconds: 5,
  points: 25,
};

/** Combo: every 5 motes in a row without a hit raises the multiplier, to a cap. */
export const COMBO = { perLevel: 5, maxMultiplier: 5 };

export const PALETTE = {
  spaceTop: '#070a1c',
  spaceBottom: '#141033',
  reefA: '#37e6c8',
  reefB: '#7a5cff',
  reefC: '#ff5ca8',
  mote: '#ffd94d',
  moteCore: '#fff3b0',
  shard: '#b04dff',
  shardCore: '#ff4d6d',
  chaser: '#ff5c5c',
  player: '#4de8ff',
  playerCore: '#eafcff',
  shield: '#6ef3ff',
  magnet: '#ff9d4d',
  slow: '#b78cff',
  text: '#f2f5ff',
  muted: '#9aa3c7',
  panel: 'rgba(10, 14, 34, 0.82)',
  heart: '#ff5c7a',
  heartEmpty: '#3a4066',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-harvest.best';
