import * as THREE from 'three';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function glowTexture(inner = '255,255,255', outer = '203,190,255') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${inner},1)`);
  g.addColorStop(0.28, `rgba(${outer},0.6)`);
  g.addColorStop(0.65, `rgba(${outer},0.16)`);
  g.addColorStop(1, `rgba(${outer},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function proceduralPetal(colors, offset = 0) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const top = size * 0.08;
  const h = size * 0.84;
  const w = size * 0.54;
  const path = new Path2D();
  path.moveTo(cx + offset * 8, top);
  path.bezierCurveTo(cx + w * 0.38, top + h * 0.14, cx + w * 0.56, top + h * 0.62, cx + w * 0.2, top + h * 0.88);
  path.bezierCurveTo(cx + w * 0.08, top + h * 1.0, cx - w * 0.18, top + h * 0.92, cx - w * 0.34, top + h * 0.94);
  path.bezierCurveTo(cx - w * 0.5, top + h * 0.7, cx - w * 0.48, top + h * 0.3, cx - w * 0.22, top + h * 0.12);
  path.bezierCurveTo(cx - w * 0.08, top + h * 0.03, cx + w * 0.08, top + h * 0.02, cx + offset * 8, top);
  path.closePath();
  const grad = ctx.createLinearGradient(cx - w * 0.5, top, cx + w * 0.5, top + h);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.55, colors[1]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  ctx.fill(path);
  const glow = ctx.createRadialGradient(cx, top + h * 0.5, 2, cx, top + h * 0.5, w * 0.8);
  glow.addColorStop(0, 'rgba(255,255,255,.5)');
  glow.addColorStop(0.7, 'rgba(255,255,255,.04)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(255,255,255,.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke(path);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PETAL_SETS = [
  ['#f2ecff', '#c3bdf0', '#8f92d2'],
  ['#e8e3ff', '#b6b0ea', '#7e82c5'],
  ['#faf4ff', '#d6cdf6', '#a0a0dd'],
  ['#eee8ff', '#cac4ef', '#999cd8'],
];

export function createBookDissolve({ cardRect, coverRect, coverColor = '#8C90CB' }) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const canvas = document.createElement('canvas');
  canvas.className = 'book-dissolve-canvas';
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '460',
    pointerEvents: 'none',
  });
  document.body.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -100, 100);
  camera.position.set(0, 0, 20);

  const rect = coverRect && coverRect.width ? coverRect : cardRect;
  const cx = rect.left + rect.width / 2 - w / 2;
  const cy = h / 2 - (rect.top + rect.height / 2);
  const cardCx = cardRect.left + cardRect.width / 2 - w / 2;
  const cardCy = h / 2 - (cardRect.top + cardRect.height / 2);

  const procedural = PETAL_SETS.map((colors, i) => proceduralPetal(colors, i - 1.5));
  const petalTextures = [...procedural];
  const realPetals = [1, 2, 3, 4];
  const materials = [];
  const petals = [];
  const shards = [];
  const dust = [];
  const loader = new THREE.TextureLoader();
  const petalTexBySlot = [];
  realPetals.forEach((n, index) => {
    loader.load(
      `/assets/petals/petal-${n}.png`,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        petalTextures[index] = tex;
        petalTexBySlot[index]?.forEach((mat) => {
          mat.map = tex;
          mat.needsUpdate = true;
        });
      },
      undefined,
      () => {},
    );
  });

  const paperTex = proceduralPetal(['#eee1cc', '#d8c6a9', '#b6a482'], 0);
  const flashTex = glowTexture('255,255,255', '199,187,255');
  const dustTex = glowTexture('255,252,255', '218,205,255');

  const flashMat = new THREE.SpriteMaterial({
    map: flashTex,
    color: new THREE.Color(coverColor).lerp(new THREE.Color('#f4ecff'), 0.55),
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const flash = new THREE.Sprite(flashMat);
  flash.position.set(cardCx, cardCy, 10);
  flash.scale.set(rect.width * 1.9, rect.height * 1.65, 1);
  scene.add(flash);

  const tintPalette = ['#ffffff', '#f2ebff', '#e8dfff', '#f8f2ff'];
  const petalCount = 108;
  for (let i = 0; i < petalCount; i += 1) {
    const slot = i % 4;
    const mat = new THREE.SpriteMaterial({
      map: petalTextures[slot],
      color: new THREE.Color(tintPalette[i % tintPalette.length]),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
    });
    if (!petalTexBySlot[slot]) petalTexBySlot[slot] = [];
    petalTexBySlot[slot].push(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);

    const u = rand(-0.56, 0.56);
    const v = rand(-0.55, 0.55);
    const x = rect.left + rect.width / 2 + u * rect.width;
    const y = rect.top + rect.height / 2 + v * rect.height;
    const wx = x - w / 2;
    const wy = h / 2 - y;
    const dx = wx - cx;
    const dy = wy - cy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx) + rand(-0.5, 0.5);
    const speed = rand(55, 285) * (0.55 + Math.min(0.8, len / Math.max(rect.width, 1)));
    const upBias = rand(-55, 145);
    petals.push({
      sprite,
      mat,
      homeX: wx,
      homeY: wy,
      x: wx,
      y: wy,
      z: rand(-26, 8),
      vx: Math.cos(angle) * speed + rand(-15, 25),
      vy: Math.sin(angle) * speed - upBias,
      gravity: rand(105, 160),
      wind: rand(10, 34),
      phase: rand(0, TAU),
      flap: rand(5, 11),
      spin: rand(-3.2, 3.2),
      rot: rand(0, TAU),
      size: rand(16, 39),
      delay: rand(0, 0.22),
      life: rand(1.8, 3.1),
      alpha: rand(0.62, 0.95),
      active: false,
    });
  }

  const paperMatBase = new THREE.SpriteMaterial({
    map: paperTex,
    color: new THREE.Color('#f4ead9').lerp(new THREE.Color(coverColor), 0.08),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  for (let i = 0; i < 11; i += 1) {
    const mat = paperMatBase.clone();
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    const x = cardRect.left + cardRect.width * rand(0.35, 1.02);
    const y = cardRect.top + cardRect.height * rand(0.15, 0.98);
    shards.push({
      sprite,
      mat,
      x: x - w / 2,
      y: h / 2 - y,
      vx: rand(4, 85),
      vy: rand(-35, 90),
      gravity: rand(65, 110),
      phase: rand(0, TAU),
      spin: rand(-1.3, 1.3),
      rot: rand(0, TAU),
      size: rand(18, 42),
      delay: rand(0.03, 0.26),
      life: rand(2.1, 3.4),
      alpha: rand(0.34, 0.62),
      active: false,
    });
  }

  const dustPositions = [];
  for (let i = 0; i < 26; i += 1) {
    dustPositions.push({
      x: cx + rand(-rect.width * 0.55, rect.width * 0.55),
      y: cy + rand(-rect.height * 0.5, rect.height * 0.5),
      vx: rand(-20, 40),
      vy: rand(10, 80),
      size: rand(2.5, 8),
      phase: rand(0, TAU),
    });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustPositions.length * 3), 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustTex,
    color: 0xe8ddff,
    size: 5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  let disposed = false;
  let raf = 0;
  let last = 0;
  let elapsed = 0;
  let resolveDone;
  const done = new Promise((resolve) => { resolveDone = resolve; });
  const totalLife = 3.2;

  function activate(list) {
    list.forEach((p) => { p.active = false; });
  }
  activate(petals);
  activate(shards);

  function tick(now) {
    if (disposed) return;
    const dt = Math.min(0.035, (now - (last || now)) / 1000 || 0.016);
    last = now;
    elapsed += dt;
    const time = elapsed;
    let alive = false;

    petals.forEach((p) => {
      if (time < p.delay) return;
      p.active = true;
      alive = true;
      const age = time - p.delay;
      if (age > p.life) {
        p.sprite.visible = false;
        return;
      }
      p.vy -= p.gravity * dt;
      p.vx += Math.sin(age * 1.3 + p.phase) * p.wind * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const fade = Math.min(1, age / 0.16) * (1 - clamp01((age - p.life * 0.64) / (p.life * 0.36)));
      const flap = 0.52 + 0.48 * Math.abs(Math.cos(age * p.flap + p.phase));
      p.sprite.visible = true;
      p.sprite.position.set(p.x, p.y, p.z);
      p.sprite.scale.set(p.size * flap, p.size * 1.15, 1);
      p.mat.rotation = p.rot;
      p.mat.opacity = p.alpha * fade;
    });

    shards.forEach((s) => {
      if (time < s.delay) return;
      alive = true;
      const age = time - s.delay;
      if (age > s.life) {
        s.sprite.visible = false;
        return;
      }
      s.vy -= s.gravity * dt;
      s.x += (s.vx + Math.sin(age * 1.1 + s.phase) * 12) * dt;
      s.y += s.vy * dt;
      s.rot += s.spin * dt;
      const fade = Math.min(1, age / 0.2) * (1 - clamp01((age - s.life * 0.62) / (s.life * 0.38)));
      s.sprite.visible = true;
      s.sprite.position.set(s.x, s.y, 2);
      s.sprite.scale.set(s.size * (0.7 + Math.abs(Math.cos(age * 3.1 + s.phase)) * 0.3), s.size, 1);
      s.mat.rotation = s.rot;
      s.mat.opacity = s.alpha * fade;
    });

    const flashFade = Math.max(0, 1 - time / 0.42);
    flashMat.opacity = 0.48 * flashFade * flashFade;

    const positions = dustGeo.getAttribute('position');
    dustPositions.forEach((d, i) => {
      d.x += (d.vx + Math.sin(time * 1.5 + d.phase) * 9) * dt;
      d.y += d.vy * dt;
      positions.setXYZ(i, d.x, d.y, 4);
    });
    positions.needsUpdate = true;
    dustMat.opacity = Math.min(1, time / 0.25) * Math.max(0, 1 - time / 2.2) * 0.55;

    renderer.render(scene, camera);
    if (time >= totalLife || (time > 2 && !alive)) {
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    if (disposed) return;
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    scene.traverse((obj) => {
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    paperTex.dispose();
    flashTex.dispose();
    dustTex.dispose();
    procedural.forEach((t) => t.dispose());
    petalTextures.forEach((t) => {
      if (!procedural.includes(t)) t.dispose();
    });
    renderer.dispose();
    canvas.remove();
    resolveDone?.();
  }

  raf = requestAnimationFrame(tick);

  return {
    done,
    dispose: finish,
  };
}