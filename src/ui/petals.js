import { getSettings, subscribe } from '../core/store.js';
import { clamp, loadImage } from '../core/utils.js';

const TAU = Math.PI * 2;
const COLORS = [
  ['#DADCF5', '#B0B4E6', '#8C91CF'],
  ['#C9CCEF', '#A1A5DB', '#7A80C0'],
  ['#E4E3F5', '#BEC0E8', '#999ED6'],
];

let canvas = null;
let ctx = null;
let width = 0;
let height = 0;
let dpr = 1;
let petals = [];
let burst = [];
let sprites = [];
let softSprites = [];
let artSprites = [];
let artSoftSprites = [];
let artPetalMode = false;
let petalArtRequested = false;
let raf = 0;
let running = false;
let lastTime = 0;
let settings = null;
let systemReduce = false;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function makeSprite(colors, blur = 0) {
  const size = 220;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.filter = blur ? `blur(${blur}px)` : 'none';

  const cx = size / 2;
  const cy = size / 2;
  const w = size * 0.54;
  const h = size * 0.78;
  const top = cy - h * 0.5;

  const path = new Path2D();
  path.moveTo(cx, top);
  path.bezierCurveTo(cx + w * 0.34, top + h * 0.12, cx + w * 0.5, top + h * 0.55, cx + w * 0.3, top + h * 0.8);
  path.bezierCurveTo(cx + w * 0.21, top + h * 0.95, cx + w * 0.02, top + h * 0.86, cx - w * 0.08, top + h * 0.97);
  path.bezierCurveTo(cx - w * 0.28, top + h * 0.88, cx - w * 0.42, top + h * 0.66, cx - w * 0.4, top + h * 0.42);
  path.bezierCurveTo(cx - w * 0.38, top + h * 0.18, cx - w * 0.2, top + h * 0.08, cx, top);
  path.closePath();

  const grad = g.createLinearGradient(cx - w * 0.4, top, cx + w * 0.4, top + h);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.52, colors[1]);
  grad.addColorStop(1, colors[2]);
  g.fillStyle = grad;
  g.fill(path);

  const glow = g.createRadialGradient(cx - w * 0.12, top + h * 0.34, 4, cx, top + h * 0.58, w * 0.72);
  glow.addColorStop(0, 'rgba(255,255,255,.55)');
  glow.addColorStop(0.55, 'rgba(255,255,255,.08)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);

  g.strokeStyle = 'rgba(255,255,255,.34)';
  g.lineWidth = 1.2;
  g.stroke(path);

  g.globalAlpha = 0.24;
  g.strokeStyle = '#5f63a2';
  g.lineWidth = 1;
  for (let i = -2; i <= 2; i += 1) {
    g.beginPath();
    g.moveTo(cx + i * 4, top + h * 0.06);
    g.bezierCurveTo(
      cx + i * 10 + w * 0.1,
      top + h * 0.4,
      cx + i * 13,
      top + h * 0.66,
      cx + i * 16,
      top + h * 0.9,
    );
    g.stroke();
  }

  g.globalAlpha = 0.22;
  g.strokeStyle = '#ffffff';
  g.beginPath();
  g.moveTo(cx, top + h * 0.06);
  g.bezierCurveTo(cx - w * 0.16, top + h * 0.26, cx - w * 0.22, top + h * 0.5, cx - w * 0.25, top + h * 0.72);
  g.stroke();
  g.globalCompositeOperation = 'source-over';
  return c;
}

function buildSprites() {
  if (sprites.length) return;
  sprites = COLORS.map((colors) => makeSprite(colors, 0));
  softSprites = COLORS.map((colors) => makeSprite(colors, 4));
}

function activeSpriteCount() {
  return artPetalMode ? artSprites.length : sprites.length;
}

async function loadArtSprites() {
  if (petalArtRequested) return;
  petalArtRequested = true;
  try {
    const sources = [1, 2, 3, 4].map((n) => '/assets/petals/petal-' + n + '.png');
    const images = await Promise.all(sources.map((src) => loadImage(src)));
    artSprites = images;
    artSoftSprites = images.map((img) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const g = canvas.getContext('2d');
      g.filter = 'blur(4px)';
      g.drawImage(img, 0, 0, 512, 512);
      return canvas;
    });
    artPetalMode = true;
    [...petals, ...burst].forEach((p) => {
      p.spriteIndex = Math.floor(rand(0, 4));
    });
    syncCount();
    if (!running && settings?.petals) drawStaticFrame();
  } catch (err) {
    console.warn('[petals] watercolor petals unavailable, using procedural petals', err);
  }
}

function drawPetal(p) {
  const set = artPetalMode
    ? (p.soft ? artSoftSprites : artSprites)
    : (p.soft ? softSprites : sprites);
  const sprite = set[p.spriteIndex % set.length];
  if (!sprite) return;
  const flutter = 0.3 + 0.7 * Math.abs(Math.cos(p.phase + p.time * p.flutter));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(flutter, 1);
  ctx.globalAlpha = p.alpha * (artPetalMode ? 0.82 : 1);
  const s = p.size * (artPetalMode ? 1.08 : 1);
  ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
  ctx.restore();
}

function createPetal(initial = false) {
  const depth = Math.random();
  const size = 12 + depth * 22 + rand(0, 8);
  return {
    x: rand(-40, width + 40),
    y: initial ? rand(-height * 0.15, height) : rand(-height * 0.28, -size),
    size,
    vy: 12 + depth * 24 + rand(0, 10),
    vx: 4 + depth * 9,
    rot: rand(0, TAU),
    vr: rand(-0.45, 0.45) * (0.5 + depth),
    sway: rand(0.4, 1.1),
    swayAmp: 10 + depth * 24,
    phase: rand(0, TAU),
    time: rand(0, 20),
    flutter: rand(0.8, 2.2),
    alpha: rand(0.28, 0.55) + depth * 0.28,
    spriteIndex: Math.floor(rand(0, activeSpriteCount())),
    soft: depth < 0.32,
  };
}

function targetCount() {
  const density = clamp(settings?.petalDensity ?? 0.55, 0.1, 1);
  const base = Math.round(clamp((width * height) / 38000 * (0.3 + density * 1.55), 7, 46));
  return artPetalMode ? Math.round(clamp(base * 0.82, 7, 46)) : base;
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  syncCount();
  if (!running) drawStaticFrame();
}

function syncCount() {
  if (!ctx) return;
  const target = targetCount();
  while (petals.length < target) petals.push(createPetal(true));
  if (petals.length > target) petals.length = target;
}

function drawStaticFrame() {
  ctx.clearRect(0, 0, width, height);
  petals.forEach((p) => {
    drawPetal(p);
  });
}

function step(now) {
  if (!running) return;
  const dt = Math.min(0.04, (now - (lastTime || now)) / 1000);
  lastTime = now;

  ctx.clearRect(0, 0, width, height);
  petals.forEach((p) => {
    p.time += dt;
    p.y += p.vy * dt;
    p.x += (Math.sin(p.time * p.sway + p.phase) * p.swayAmp + p.vx) * dt;
    p.rot += p.vr * dt;
    if (p.y > height + p.size) {
      const fresh = createPetal(false);
      Object.assign(p, fresh);
      return;
    }
    if (p.x > width + p.size * 1.6) p.x = -p.size;
    if (p.x < -p.size * 2) p.x = width + p.size;
    drawPetal(p);
  });

  for (let i = burst.length - 1; i >= 0; i -= 1) {
    const b = burst[i];
    b.life += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 26 * dt;
    b.vx *= 1 - 0.55 * dt;
    b.rot += b.vr * dt;
    const fade = clamp(1 - (b.life - 1.1) / 1.5, 0, 1);
    if (b.life > 2.7) {
      burst.splice(i, 1);
      continue;
    }
    const set = artPetalMode ? artSprites : sprites;
    const sprite = set[b.spriteIndex % set.length];
    if (!sprite) continue;
    ctx.save();
    ctx.globalAlpha = b.alpha * fade;
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    const s = b.size * (artPetalMode ? 1.08 : 1);
    ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
    ctx.restore();
  }

  raf = requestAnimationFrame(step);
}

function start() {
  if (running) return;
  if (!settings?.petals) {
    ctx.clearRect(0, 0, width, height);
    return;
  }
  if (settings.reducedMotion || systemReduce) {
    drawStaticFrame();
    return;
  }
  running = true;
  lastTime = 0;
  raf = requestAnimationFrame(step);
}

function stop({ clear = false } = {}) {
  running = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (clear && ctx) ctx.clearRect(0, 0, width, height);
}

function applySettings() {
  buildSprites();
  syncCount();
  stop();
  if (settings?.petals) start();
  else if (ctx) ctx.clearRect(0, 0, width, height);
}

export function initPetals(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext('2d');
  settings = getSettings();
  systemReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  buildSprites();
  loadArtSprites();
  resize();
  applySettings();

  window.addEventListener('resize', () => {
    window.clearTimeout(resize._t);
    resize._t = window.setTimeout(() => {
      resize();
      if (settings.petals && !settings.reducedMotion && !systemReduce) {
        stop();
        start();
      }
    }, 150);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (settings.petals) {
      stop();
      start();
    }
  });

  subscribe((type) => {
    if (type !== 'settings') return;
    settings = getSettings();
    applySettings();
  });
}

export function burstPetals(count = 18, origin = null) {
  if (!ctx || !settings?.petals || settings.reducedMotion || systemReduce) return;
  buildSprites();
  const ox = origin?.x ?? width / 2;
  const oy = origin?.y ?? height * 0.55;
  for (let i = 0; i < count; i += 1) {
    const angle = rand(-Math.PI * 0.92, -Math.PI * 0.08);
    const speed = rand(60, 240);
    burst.push({
      x: ox + rand(-80, 80),
      y: oy + rand(-40, 40),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: rand(12, 26),
      rot: rand(0, TAU),
      vr: rand(-2.4, 2.4),
      alpha: rand(0.55, 0.9),
      spriteIndex: Math.floor(rand(0, activeSpriteCount())),
      life: 0,
    });
  }
  if (!running) {
    running = true;
    lastTime = 0;
    raf = requestAnimationFrame(step);
  }
}