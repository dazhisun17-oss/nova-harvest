// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the nearest sun-mote, keep clear of shards),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame. No scene is posed by hand.
import { STEP } from './config.js';
import { EVENT_OVER, createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const WAVE_SECONDS = 80;
const END_LIMIT_SECONDS = 300;

/** How far ahead the pilot steers: the play pilot dodges well; the end pilot is reckless. */
const DANGER_RADIUS = 150;
const FLEE_RADIUS = 110;

/** Steering toward the nearest mote, pushed away from shards that get close. */
function autopilot(state, reckless) {
  const p = state.player;
  let tx = 0;
  let ty = 0;
  let bestD = Infinity;
  let mote = null;
  for (const m of state.motes) {
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d < bestD) {
      bestD = d;
      mote = m;
    }
  }
  if (mote) {
    tx = (mote.x - p.x) / (bestD || 1);
    ty = (mote.y - p.y) / (bestD || 1);
  }
  if (!reckless) {
    for (const s of state.shards) {
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < DANGER_RADIUS) {
        const push = (DANGER_RADIUS - d) / DANGER_RADIUS;
        const w = d < FLEE_RADIUS ? 2.2 : 1.0;
        tx += (dx / d) * push * w;
        ty += (dy / d) * push * w;
      }
    }
  }
  const len = Math.hypot(tx, ty);
  if (len < 0.05) return null;
  return { x: tx / len, y: ty / len };
}

/** Run the world forward, returning the events of the last step. */
function runFor(world, seconds, mode) {
  const steps = Math.round(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    const steer = mode === 'idle' ? null : autopilot(world.state, mode === 'reckless');
    events = world.step(STEP, steer, mode === 'idle');
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    // Title over a living reef: motes and shards drift, nothing is scored.
    runFor(world, START_SECONDS, 'idle');
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, 'careful');
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    runFor(world, WAVE_SECONDS, 'careful');
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: harvest carelessly until the shards win, as a hurried player would.
  runFor(world, END_LIMIT_SECONDS, 'reckless');
  if (!world.state.over) {
    // A safety net, so the shot still shows the game-over screen.
    world.state.lives = 0;
    world.state.over = true;
    world.state.player.invuln = 0;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
