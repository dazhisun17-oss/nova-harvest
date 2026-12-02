// The simulation: one harvester drone, falling sun-motes to collect, void
// shards to dodge, waves with a quota, combos, power-ups and particles.
// Pure state and rules — no drawing, no input — so the screenshot scenes can
// drive it with an autopilot and get exactly what a real game looks like.

import { COMBO, FIELD, LIVES, MOTE, PLAYER, POWERUP, SHARD, waveQuota } from './config.js';

export const EVENT_COLLECT = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWERUP = 16;
export const EVENT_SHIELD = 32;

export const KIND_FALL = 'fall';
export const KIND_CHASER = 'chaser';
export const KIND_SPLITTER = 'splitter';

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      time: 0,
      score: 0,
      lives: LIVES,
      wave: 1,
      combo: 0,
      quota: 0,
      quotaTarget: waveQuota(1),
      player: {
        x: FIELD.width / 2,
        y: FIELD.height - 120,
        vx: 0,
        vy: 0,
        radius: PLAYER.radius,
        shield: 0,
        magnet: 0,
        slow: 0,
        invuln: 0,
        trail: [],
      },
      motes: [],
      shards: [],
      powerups: [],
      particles: [],
      floaters: [],
      moteTimer: 0.3,
      shardTimer: 1.2,
      powerupTimer: POWERUP.intervalSeconds,
      banner: { text: 'WAVE 1', sub: 'Harvest the falling light', t: 2.4 },
      shake: 0,
      over: false,
      stats: { collected: 0, hits: 0, wavesCleared: 0 },
    };
  }

  function reset() {
    const next = freshState();
    for (const key of Object.keys(next)) state[key] = next[key];
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5 + random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 0.9 });
  }

  function multiplier() {
    return Math.min(1 + Math.floor(state.combo / COMBO.perLevel), COMBO.maxMultiplier);
  }

  function spawnMote() {
    state.motes.push({
      baseX: 30 + random() * (FIELD.width - 60),
      x: 0,
      y: -20,
      vy: MOTE.fallSpeed + state.wave * MOTE.fallSpeedPerWave + random() * 45,
      phase: random() * Math.PI * 2,
      sway: 20 + random() * MOTE.sway,
      r: MOTE.radius,
      pulse: random() * Math.PI * 2,
    });
  }

  function spawnShard() {
    const roll = random();
    let kind = KIND_FALL;
    if (state.wave >= SHARD.splitterFromWave && roll < 0.16) kind = KIND_SPLITTER;
    else if (state.wave >= SHARD.chaserFromWave && roll < 0.42) kind = KIND_CHASER;
    state.shards.push({
      x: 30 + random() * (FIELD.width - 60),
      y: -24,
      vx: 0,
      vy: SHARD.fallSpeed + state.wave * SHARD.fallSpeedPerWave + random() * 60,
      r: SHARD.radius,
      kind,
      rot: random() * Math.PI * 2,
      vr: (random() - 0.5) * 3,
      split: false,
    });
  }

  function spawnPowerup() {
    const kinds = ['shield', 'magnet', 'slow'];
    state.powerups.push({
      x: 40 + random() * (FIELD.width - 80),
      y: -20,
      vy: POWERUP.fallSpeed,
      r: POWERUP.radius,
      kind: kinds[Math.floor(random() * kinds.length)],
      phase: random() * Math.PI * 2,
    });
  }

  function clearWave() {
    const bonus = 50 * state.wave;
    state.score += bonus;
    state.stats.wavesCleared += 1;
    state.wave += 1;
    state.quota = 0;
    state.quotaTarget = waveQuota(state.wave);
    state.banner = {
      text: `WAVE ${state.wave}`,
      sub: `Quota: ${state.quotaTarget} sun-motes  ·  bonus +${bonus}`,
      t: 2.4,
    };
  }

  function collectMote(mote) {
    state.combo += 1;
    const points = MOTE.points * multiplier();
    state.score += points;
    state.quota += 1;
    state.stats.collected += 1;
    burst(mote.x, mote.y, '#ffd94d', 12, 180);
    floater(mote.x, mote.y - 14, `+${points}`, '#ffe98a');
    let events = EVENT_COLLECT;
    if (state.quota >= state.quotaTarget) {
      clearWave();
      events |= EVENT_WAVE;
    }
    return events;
  }

  function hitShard(shard) {
    // A shield eats the shard instead of a life.
    if (state.player.shield > 0) {
      state.player.shield = 0;
      state.player.invuln = 1;
      burst(shard.x, shard.y, '#6ef3ff', 16, 220);
      floater(state.player.x, state.player.y - 30, 'SHIELD!', '#6ef3ff');
      return EVENT_SHIELD;
    }
    state.lives -= 1;
    state.combo = 0;
    state.stats.hits += 1;
    state.player.invuln = PLAYER.invulnerableSeconds;
    state.shake = 14;
    burst(state.player.x, state.player.y, '#ff4d6d', 26, 300);
    floater(state.player.x, state.player.y - 30, 'HIT!', '#ff8ba0');
    if (state.lives <= 0) {
      state.over = true;
      burst(state.player.x, state.player.y, '#4de8ff', 40, 380);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function stepPlayer(dt, steer) {
    const p = state.player;
    if (steer) {
      p.vx += steer.x * PLAYER.accel * dt;
      p.vy += steer.y * PLAYER.accel * dt;
    }
    const damp = Math.exp(-PLAYER.damping * dt);
    p.vx *= damp;
    p.vy *= damp;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.maxSpeed) {
      p.vx = (p.vx / speed) * PLAYER.maxSpeed;
      p.vy = (p.vy / speed) * PLAYER.maxSpeed;
    }
    p.x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
    p.y = Math.min(FIELD.height - p.radius, Math.max(64 + p.radius, p.y + p.vy * dt));
    if (p.x <= p.radius || p.x >= FIELD.width - p.radius) p.vx = 0;
    if (p.y <= 64 + p.radius || p.y >= FIELD.height - p.radius) p.vy = 0;
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.pop();
    if (p.shield > 0) p.shield -= dt;
    if (p.magnet > 0) p.magnet -= dt;
    if (p.slow > 0) p.slow -= dt;
    if (p.invuln > 0) p.invuln -= dt;
  }

  function stepMotes(dt, ts) {
    const p = state.player;
    for (let i = state.motes.length - 1; i >= 0; i -= 1) {
      const m = state.motes[i];
      m.y += m.vy * dt * ts;
      m.x = m.baseX + Math.sin(state.time * 1.4 + m.phase) * m.sway;
      m.pulse += dt * 5;
      if (p.magnet > 0) {
        const dx = p.x - m.x;
        const dy = p.y - m.y;
        const d = Math.hypot(dx, dy);
        if (d < POWERUP.magnetRadius && d > 1) {
          m.x += (dx / d) * 340 * dt;
          m.y += (dy / d) * 340 * dt;
          m.baseX = m.x;
        }
      }
      if (m.y > FIELD.height + 30) state.motes.splice(i, 1);
    }
  }

  function stepShards(dt, ts) {
    const p = state.player;
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const s = state.shards[i];
      s.rot += s.vr * dt * ts;
      if (s.kind === KIND_CHASER) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const d = Math.hypot(dx, dy) || 1;
        const sp = SHARD.chaserSpeed + state.wave * 6;
        s.vx += ((dx / d) * sp - s.vx) * Math.min(1, 2.2 * dt * ts);
        s.vy += ((dy / d) * sp - s.vy) * Math.min(1, 2.2 * dt * ts);
        s.x += s.vx * dt * ts;
        s.y += s.vy * dt * ts;
      } else {
        s.x += s.vx * dt * ts;
        s.y += s.vy * dt * ts;
      }
      if (s.kind === KIND_SPLITTER && !s.split && s.y > FIELD.height * 0.62) {
        s.split = true;
        for (const dir of [-1, 1]) {
          state.shards.push({
            x: s.x, y: s.y,
            vx: dir * 130,
            vy: s.vy * 0.7,
            r: s.r * 0.62,
            kind: KIND_FALL,
            rot: random() * Math.PI * 2,
            vr: (random() - 0.5) * 4,
            split: true,
          });
        }
        state.shards.splice(i, 1);
        continue;
      }
      if (s.y > FIELD.height + 40 || s.x < -40 || s.x > FIELD.width + 40) state.shards.splice(i, 1);
    }
  }

  function stepPowerups(dt, ts) {
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.y += u.vy * dt * ts;
      u.phase += dt * 3;
      if (u.y > FIELD.height + 30) state.powerups.splice(i, 1);
    }
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-2 * dt);
      pt.vy *= Math.exp(-2 * dt);
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  function collide() {
    const p = state.player;
    let events = 0;
    for (let i = state.motes.length - 1; i >= 0; i -= 1) {
      const m = state.motes[i];
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < PLAYER.collectRadius + m.r) {
        state.motes.splice(i, 1);
        events |= collectMote(m);
      }
    }
    if (p.invuln <= 0) {
      for (let i = state.shards.length - 1; i >= 0; i -= 1) {
        const s = state.shards[i];
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < p.radius + s.r - 2) {
          state.shards.splice(i, 1);
          events |= hitShard(s);
          if (state.over) break;
        }
      }
    }
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      const d = Math.hypot(u.x - p.x, u.y - p.y);
      if (d < PLAYER.collectRadius + u.r) {
        state.powerups.splice(i, 1);
        if (u.kind === 'shield') p.shield = POWERUP.shieldSeconds;
        else if (u.kind === 'magnet') p.magnet = POWERUP.magnetSeconds;
        else p.slow = POWERUP.slowSeconds;
        state.score += POWERUP.points;
        burst(u.x, u.y, '#b78cff', 14, 200);
        floater(u.x, u.y - 14, u.kind.toUpperCase(), '#d9c2ff');
        events |= EVENT_POWERUP;
      }
    }
    return events;
  }

  /**
   * Advance the world one fixed step. `steer` is a normalised direction
   * vector or null; `attract` runs the title-screen backdrop: motes and
   * shards drift, nothing is collected and nothing can hurt the drone.
   */
  function step(dt, steer, attract) {
    state.time += dt;
    if (state.banner.t > 0) state.banner.t -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    const ts = state.player.slow > 0 ? 0.55 : 1;

    // Spawning.
    state.moteTimer -= dt;
    if (state.moteTimer <= 0) {
      spawnMote();
      const base = MOTE.interval * Math.pow(MOTE.intervalScale, state.wave - 1);
      state.moteTimer = Math.max(MOTE.minInterval, base) * (0.75 + random() * 0.5);
    }
    if (!attract) {
      state.shardTimer -= dt;
      if (state.shardTimer <= 0) {
        spawnShard();
        const base = SHARD.interval * Math.pow(SHARD.intervalScale, state.wave - 1);
        state.shardTimer = Math.max(SHARD.minInterval, base) * (0.8 + random() * 0.4);
      }
      state.powerupTimer -= dt;
      if (state.powerupTimer <= 0) {
        spawnPowerup();
        state.powerupTimer = POWERUP.intervalSeconds * (0.85 + random() * 0.3);
      }
    }

    if (!attract) stepPlayer(dt, steer);
    stepMotes(dt, ts);
    if (!attract) stepShards(dt, ts);
    else {
      // Backdrop shards drift straight down, never chasing.
      for (let i = state.shards.length - 1; i >= 0; i -= 1) {
        const s = state.shards[i];
        s.y += s.vy * dt;
        s.rot += s.vr * dt;
        if (s.y > FIELD.height + 40) state.shards.splice(i, 1);
      }
      if (state.shards.length < 3 && random() < 0.01) spawnShard();
    }
    stepPowerups(dt, ts);
    stepParticles(dt);
    if (attract) return 0;
    return collide();
  }

  return { state, reset, step, multiplier };
}
