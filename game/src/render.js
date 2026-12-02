// Everything the eye sees: a pre-rendered starfield, glowing sprites drawn
// from offscreen canvases (cheap, no per-frame shadowBlur), the HUD with the
// score at the top, lives in a corner and the wave number, and the title,
// pause and game-over screens.

import { FIELD, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function mulberry32(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSprite(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}

function glowOrb(inner, outer) {
  return makeSprite(96, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.1, 0, Math.PI * 2);
    g.fill();
  });
}

function shardSprite(color, core) {
  return makeSprite(96, (g, s) => {
    const cx = s / 2;
    const cy = s / 2;
    g.translate(cx, cy);
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const a2 = a + Math.PI / 6;
      const r1 = s * 0.46;
      const r2 = s * 0.2;
      g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      g.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
    }
    g.closePath();
    g.fill();
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, s * 0.13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.arc(-s * 0.07, -s * 0.07, s * 0.05, 0, Math.PI * 2);
    g.fill();
  });
}

function ringSprite(color) {
  return makeSprite(96, (g, s) => {
    g.strokeStyle = color;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.38, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = color;
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      g.beginPath();
      g.arc(s / 2 + Math.cos(a) * s * 0.38, s / 2 + Math.sin(a) * s * 0.38, 4, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(1337);

  // ---- sprites, drawn once ----
  const moteSprite = glowOrb('#fff3b0', '#ffd94d');
  const shardSprites = {
    fall: shardSprite('#b04dff', '#ff4d6d'),
    chaser: shardSprite('#ff5c5c', '#ffb04d'),
    splitter: shardSprite('#c06bff', '#7ae0ff'),
  };
  const shieldSprite = ringSprite('#6ef3ff');
  const magnetSprite = ringSprite('#ff9d4d');
  const slowSprite = ringSprite('#b78cff');

  // ---- background, painted once ----
  const bg = document.createElement('canvas');
  bg.width = FIELD.width;
  bg.height = FIELD.height;
  {
    const g = bg.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.spaceTop);
    grad.addColorStop(1, PALETTE.spaceBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebula blobs.
    const blobs = [
      [300, 220, 260, 'rgba(122, 92, 255, 0.16)'],
      [980, 420, 300, 'rgba(255, 92, 168, 0.10)'],
      [700, 120, 220, 'rgba(55, 230, 200, 0.10)'],
      [150, 580, 200, 'rgba(77, 232, 255, 0.08)'],
    ];
    for (const [x, y, r, color] of blobs) {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Stars.
    for (let i = 0; i < 170; i += 1) {
      const x = rand() * FIELD.width;
      const y = rand() * FIELD.height;
      const r = 0.5 + rand() * 1.6;
      g.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.6})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view = {
      scale,
      ox: (canvas.width - FIELD.width * scale) / 2,
      oy: (canvas.height - FIELD.height * scale) / 2,
      w: canvas.width,
      h: canvas.height,
    };
  }

  /** CSS-pixel pointer position -> playfield coordinates. */
  function toField(cssX, cssY) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bx = cssX * dpr;
    const by = cssY * dpr;
    return { x: (bx - view.ox) / view.scale, y: (by - view.oy) / view.scale };
  }

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 16, size / 16);
    ctx.beginPath();
    ctx.moveTo(8, 14);
    ctx.bezierCurveTo(0, 8, 0, 2, 4, 2);
    ctx.bezierCurveTo(6, 2, 8, 4, 8, 5);
    ctx.bezierCurveTo(8, 4, 10, 2, 12, 2);
    ctx.bezierCurveTo(16, 2, 16, 8, 8, 14);
    ctx.closePath();
    ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    ctx.fill();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawReef(time) {
    // The aurora reef across the top, where the light is born.
    for (let layer = 0; layer < 3; layer += 1) {
      ctx.beginPath();
      const baseY = 26 + layer * 12;
      for (let x = 0; x <= FIELD.width; x += 16) {
        const y = baseY + Math.sin(x * 0.008 + time * (0.7 + layer * 0.3) + layer * 2) * 10;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = [PALETTE.reefA, PALETTE.reefB, PALETTE.reefC][layer];
      ctx.globalAlpha = 0.5 - layer * 0.12;
      ctx.lineWidth = 5 - layer;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(state) {
    const p = state.player;
    // Trail.
    for (let i = p.trail.length - 1; i >= 0; i -= 1) {
      const t = p.trail[i];
      const a = 0.22 * (1 - i / p.trail.length);
      ctx.fillStyle = `rgba(77, 232, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, PLAYER_R * (0.5 + 0.4 * (1 - i / p.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    const blink = p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
    if (blink) return; // invulnerability blink
    if (p.shield > 0) {
      const s = 74 + Math.sin(state.time * 6) * 4;
      ctx.drawImage(shieldSprite, p.x - s / 2, p.y - s / 2, s, s);
    }
    // Drone body: a dart that points where it flies.
    const angle = Math.hypot(p.vx, p.vy) > 30 ? Math.atan2(p.vy, p.vx) : -Math.PI / 2;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle + Math.PI / 2);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    glow.addColorStop(0, 'rgba(77, 232, 255, 0.5)');
    glow.addColorStop(1, 'rgba(77, 232, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 7);
    ctx.lineTo(0, 14);
    ctx.lineTo(-5, 7);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Orbiting collector ring.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(state.time * 2.4);
    ctx.strokeStyle = 'rgba(234, 252, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(state, best) {
    // Top strip.
    const strip = ctx.createLinearGradient(0, 0, 0, 64);
    strip.addColorStop(0, 'rgba(7, 10, 28, 0.85)');
    strip.addColorStop(1, 'rgba(7, 10, 28, 0)');
    ctx.fillStyle = strip;
    ctx.fillRect(0, 0, FIELD.width, 64);

    // Lives, top-left corner: hearts.
    for (let i = 0; i < 3; i += 1) {
      drawHeart(30 + i * 30, 22, 20, i < state.lives);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('LIVES', 22, 56);

    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('S C O R E', FIELD.width / 2, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 50);

    // Quota bar under the score.
    const barW = 240;
    const barX = FIELD.width / 2 - barW / 2;
    const barY = 58;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(barX, barY, barW, 8, 4);
    ctx.fill();
    const fill = Math.min(1, state.quota / state.quotaTarget);
    ctx.fillStyle = PALETTE.mote;
    if (fill > 0) {
      roundRect(barX, barY, barW * fill, 8, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`MOTES ${state.quota}/${state.quotaTarget}`, FIELD.width / 2, barY + 24);

    // Wave, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('W A V E', FIELD.width - 22, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 22, 50);

    // Combo, under the quota bar.
    if (state.combo >= COMBO_MIN_SHOW) {
      const mult = 1 + Math.floor(state.combo / 5);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.mote;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(`COMBO x${Math.min(mult, 5)}  ·  ${state.combo} in a row`, FIELD.width / 2, 102);
    }

    // Best, bottom-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`BEST ${best}`, FIELD.width - 22, FIELD.height - 16);

    // Active power-ups, bottom-left corner.
    const chips = [];
    if (state.player.shield > 0) chips.push(['SHIELD', Math.ceil(state.player.shield), PALETTE.shield]);
    if (state.player.magnet > 0) chips.push(['MAGNET', Math.ceil(state.player.magnet), PALETTE.magnet]);
    if (state.player.slow > 0) chips.push(['SLOW', Math.ceil(state.player.slow), PALETTE.slow]);
    ctx.textAlign = 'left';
    chips.forEach(([label, secs, color], i) => {
      const x = 22;
      const y = FIELD.height - 34 - i * 26;
      ctx.fillStyle = 'rgba(10, 14, 34, 0.7)';
      roundRect(x, y - 16, 104, 20, 10);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText(`${label} ${secs}s`, x + 10, y - 2);
    });
  }

  function drawBanner(state) {
    if (state.banner.t <= 0) return;
    const a = Math.min(1, state.banner.t / 0.6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(state.banner.text, FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(state.banner.sub, FIELD.width / 2, 332);
    ctx.restore();
  }

  function overlayPanel(x, y, w, h) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122, 92, 255, 0.5)';
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 18);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    overlayPanel(290, 130, 700, 440);
    const cx = FIELD.width / 2;
    const grad = ctx.createLinearGradient(cx - 260, 0, cx + 260, 0);
    grad.addColorStop(0, PALETTE.reefA);
    grad.addColorStop(0.5, PALETTE.player);
    grad.addColorStop(1, PALETTE.reefC);
    ctx.textAlign = 'center';
    ctx.fillStyle = grad;
    ctx.font = `800 76px ${FONT}`;
    ctx.fillText('NOVA', cx, 250);
    ctx.fillText('HARVEST', cx, 322);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('Harvest the falling light. Dodge the void shards.', cx, 366);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('Arrows / WASD or mouse to fly  ·  collect sun-motes to fill the quota', cx, 404);
    ctx.fillText('Chain motes for a combo  ·  grab shield, magnet and slow-time orbs', cx, 430);
    ctx.fillText('P pauses  ·  M mutes', cx, 456);
    if (best > 0) {
      ctx.fillStyle = PALETTE.mote;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(`BEST SCORE  ${best}`, cx, 494);
    }
    if (Math.floor(state.time * 2) % 2 === 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO START', cx, 540);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 350);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Press P or Space to keep harvesting', FIELD.width / 2, 390);
  }

  function drawOver(state, best) {
    overlayPanel(340, 150, 600, 400);
    const cx = FIELD.width / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5c7a';
    ctx.font = `800 60px ${FONT}`;
    ctx.fillText('GAME OVER', cx, 250);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('F I N A L   S C O R E', cx, 296);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(String(state.score), cx, 366);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`WAVE REACHED  ${state.wave}    ·    MOTES HARVESTED  ${state.stats.collected}`, cx, 408);
    ctx.fillStyle = PALETTE.mote;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`BEST  ${best}`, cx, 440);
    if (Math.floor(state.time * 2) % 2 === 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 19px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO PLAY AGAIN', cx, 500);
    }
  }

  function draw(state, screen, best) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, view.w, view.h);
    const shx = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shy = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox + shx * view.scale, view.oy + shy * view.scale);

    ctx.drawImage(bg, 0, 0);
    drawReef(state.time);

    // Motes.
    for (const m of state.motes) {
      const pulse = 30 + Math.sin(m.pulse) * 5;
      ctx.drawImage(moteSprite, m.x - pulse / 2, m.y - pulse / 2, pulse, pulse);
    }
    // Shards.
    for (const s of state.shards) {
      const size = s.r * 3.4;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.drawImage(shardSprites[s.kind] || shardSprites.fall, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    // Power-ups.
    for (const u of state.powerups) {
      const sprite = u.kind === 'shield' ? shieldSprite : u.kind === 'magnet' ? magnetSprite : slowSprite;
      const bob = Math.sin(u.phase) * 4;
      const size = 52;
      ctx.drawImage(sprite, u.x - size / 2, u.y - size / 2 + bob, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const letter = u.kind === 'shield' ? 'S' : u.kind === 'magnet' ? 'M' : 'T';
      ctx.fillText(letter, u.x, u.y + bob + 1);
      ctx.textBaseline = 'alphabetic';
    }
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Score popups.
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / 0.9);
      ctx.fillStyle = f.color;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (screen !== SCREEN_OVER) drawPlayer(state);
    drawHud(state, best);
    drawBanner(state);

    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, toField };
}

const PLAYER_R = 16;
const COMBO_MIN_SHOW = 5;
