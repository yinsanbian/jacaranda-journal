import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const easeOut = (v) => 1 - (1 - clamp01(v)) ** 3;
const easeOutBack = (v) => {
  const t = clamp01(v);
  const c = 1.70158;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = seeded(20261124);
const rand = (a, b) => a + rnd() * (b - a);

function glowTexture(inner = '255,255,255', outer = '198,188,255') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${inner},1)`);
  g.addColorStop(0.22, `rgba(${outer},0.78)`);
  g.addColorStop(0.58, `rgba(${outer},0.21)`);
  g.addColorStop(1, `rgba(${outer},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePetalGeometry(length = 0.17, width = 0.125, cup = 0.095) {
  const uSeg = 9;
  const vSeg = 6;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const base = new THREE.Color('#fbf6ff');
  const mid = new THREE.Color('#d8d2f6');
  const tip = new THREE.Color('#b4b2ea');
  const vein = new THREE.Color('#8c8dcc').multiplyScalar(0.78);

  for (let iu = 0; iu <= uSeg; iu += 1) {
    const u = iu / uSeg;
    const spread = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 0.64);
    for (let iv = 0; iv <= vSeg; iv += 1) {
      const v = (iv / vSeg) * 2 - 1;
      const w = width * spread * (1 - 0.1 * u);
      const x = u * length + Math.sin(v * 4 + u * 5) * 0.006 * u;
      const y = v * w * (1 + 0.1 * Math.sin(u * 9));
      const z = cup * spread * (0.2 + 0.98 * u) + 0.022 * v * v + Math.sin(u * 7 + v * 3) * 0.009 * u;
      positions.push(x, y, z);
      uvs.push(u, (v + 1) / 2);
      const c = base.clone().lerp(mid, smooth(u / 0.55)).lerp(tip, smooth((u - 0.5) / 0.5));
      if (Math.abs(v) < 0.18 && u < 0.78) c.lerp(vein, 0.24 * (1 - u));
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let iu = 0; iu < uSeg; iu += 1) {
    for (let iv = 0; iv < vSeg; iv += 1) {
      const a = iu * (vSeg + 1) + iv;
      const b = a + vSeg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function colorize(geo, hex, jitter = 0) {
  const base = new THREE.Color(hex);
  const count = geo.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const v = 1 + (jitter ? rand(-jitter, jitter) : 0);
    colors[i * 3] = base.r * v;
    colors[i * 3 + 1] = base.g * v;
    colors[i * 3 + 2] = base.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function makeFlowerGeometry() {
  const petal = makePetalGeometry();
  const parts = [];
  for (let i = 0; i < 5; i += 1) {
    const g = petal.clone();
    const m = new THREE.Matrix4().makeRotationZ((i * TAU) / 5 + rand(-0.045, 0.045));
    m.multiply(new THREE.Matrix4().makeRotationX(rand(-0.08, 0.08)));
    g.applyMatrix4(m);
    parts.push(g);
  }

  const throat = new THREE.SphereGeometry(0.045, 9, 7);
  throat.scale(0.72, 0.72, 1.2);
  throat.translate(0, 0, 0.03);
  colorize(throat, '#6565ab', 0.08);
  parts.push(throat);

  const heart = new THREE.SphereGeometry(0.017, 7, 5);
  heart.translate(0, 0, 0.088);
  colorize(heart, '#e2cf9e', 0.04);
  parts.push(heart);

  const geo = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  petal.dispose();
  return geo;
}

function makeLeafGeometry(length = 0.09, width = 0.03) {
  const uSeg = 5;
  const vSeg = 4;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const base = new THREE.Color('#76866f');
  const tip = new THREE.Color('#aab79a');
  for (let iu = 0; iu <= uSeg; iu += 1) {
    const u = iu / uSeg;
    for (let iv = 0; iv <= vSeg; iv += 1) {
      const v = (iv / vSeg) * 2 - 1;
      const w = width * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 0.75);
      positions.push(u * length, v * w, 0.025 * Math.sin(Math.PI * u) + 0.006 * v * v);
      uvs.push(u, (v + 1) / 2);
      const c = base.clone().lerp(tip, smooth(u));
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let iu = 0; iu < uSeg; iu += 1) {
    for (let iv = 0; iv < vSeg; iv += 1) {
      const a = iu * (vSeg + 1) + iv;
      const b = a + vSeg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeLeafSprayGeometry() {
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.0028, 0.0012, 0.34, 4, 1, true);
  stem.translate(0, 0.17, 0);
  colorize(stem, '#6e7a63', 0.05);
  parts.push(stem);
  for (let i = 0; i < 4; i += 1) {
    const y = 0.07 + i * 0.068;
    for (const side of [-1, 1]) {
      const leaf = makeLeafGeometry(0.09 + i * 0.008, 0.027);
      leaf.applyMatrix4(new THREE.Matrix4().makeRotationZ(side * (1.0 + i * 0.05)));
      leaf.applyMatrix4(new THREE.Matrix4().makeTranslation(0, y, 0));
      parts.push(leaf);
    }
  }
  const tip = makeLeafGeometry(0.095, 0.029);
  tip.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.33, 0));
  parts.push(tip);
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  return merged;
}

function makeTubeGeometry(curve, radiusStart, radiusEnd, segments = 26, radial = 6) {
  const positions = [];
  const uvs = [];
  const colors = [];
  const ts = [];
  const indices = [];
  const dark = new THREE.Color('#604b38');
  const light = new THREE.Color('#a08667');
  const frames = [];
  const prevTangent = curve.getTangentAt(0).normalize();
  let up = new THREE.Vector3(0, 1, 0);
  if (Math.abs(up.dot(prevTangent)) > 0.9) up.set(1, 0, 0);
  up.addScaledVector(prevTangent, -up.dot(prevTangent)).normalize();
  let side = new THREE.Vector3().crossVectors(prevTangent, up).normalize();
  let tangentPrev = prevTangent.clone();
  const qTransport = new THREE.Quaternion();
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    if (i > 0) {
      qTransport.setFromUnitVectors(tangentPrev, tangent);
      up.applyQuaternion(qTransport);
      side.applyQuaternion(qTransport);
      up.addScaledVector(tangent, -up.dot(tangent)).normalize();
      side.crossVectors(tangent, up).normalize();
      tangentPrev.copy(tangent);
    }
    frames.push({ p, side, up });
    const radius = radiusStart + (radiusEnd - radiusStart) * Math.pow(t, 0.78);
    for (let j = 0; j <= radial; j += 1) {
      const a = (j / radial) * TAU;
      const nx = Math.cos(a) * side.x + Math.sin(a) * up.x;
      const ny = Math.cos(a) * side.y + Math.sin(a) * up.y;
      const nz = Math.cos(a) * side.z + Math.sin(a) * up.z;
      positions.push(p.x + nx * radius, p.y + ny * radius, p.z + nz * radius);
      uvs.push(j / radial, t);
      ts.push(t);
      const shade = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(a + 0.8)) + 0.05 * Math.sin(t * 31 + j);
      const c = dark.clone().lerp(light, 0.2 + shade * 0.52);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aBranchT', new THREE.Float32BufferAttribute(ts, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function svgWorld(x, y, z = 0) {
  return new THREE.Vector3((x - 110) / 55, (145 - y) / 55, z);
}

function svgMainPoints() {
  const segments = [
    [[18, 292], [62, 244], [92, 190], [118, 136]],
    [[118, 136], [142, 88], [172, 52], [218, 22]],
  ];
  const points = [];
  segments.forEach((seg, segmentIndex) => {
    const [a, b, c, d] = seg.map(([x, y]) => new THREE.Vector2(x, y));
    const steps = 18;
    for (let i = segmentIndex === 0 ? 0 : 1; i <= steps; i += 1) {
      const t = i / steps;
      const u = 1 - t;
      const x = u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x;
      const y = u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y;
      points.push(svgWorld(x, y, Math.sin(t * Math.PI) * 0.08 + segmentIndex * 0.04));
    }
  });
  return points;
}

function buildBranches() {
  const main = svgMainPoints();
  const trunkCurve = new THREE.CatmullRomCurve3(main, false, 'centripetal');
  const list = [{ points: main.map((v) => [v.x, v.y, v.z]), r0: 0.052, r1: 0.011, start: 0, dur: 2.05, flowers: 10, leaves: 3 }];
  const twigs = [
    { t: 0.21, side: 1, len: 0.34, lift: 0.16, start: 0.42, dur: 0.7, flowers: 0, leaves: 2 },
    { t: 0.33, side: -1, len: 0.56, lift: 0.28, start: 0.6, dur: 0.82, flowers: 3, leaves: 2 },
    { t: 0.46, side: 1, len: 0.46, lift: 0.24, start: 0.84, dur: 0.78, flowers: 3, leaves: 2 },
    { t: 0.59, side: -1, len: 0.64, lift: 0.3, start: 1.08, dur: 0.86, flowers: 3, leaves: 2 },
    { t: 0.72, side: 1, len: 0.54, lift: 0.26, start: 1.34, dur: 0.8, flowers: 3, leaves: 2 },
    { t: 0.84, side: -1, len: 0.58, lift: 0.28, start: 1.58, dur: 0.78, flowers: 3, leaves: 2 },
    { t: 0.92, side: 1, len: 0.38, lift: 0.2, start: 1.76, dur: 0.7, flowers: 2, leaves: 1 },
  ];
  twigs.forEach((twig) => {
    const p = trunkCurve.getPointAt(twig.t);
    const tangent = trunkCurve.getTangentAt(twig.t).normalize();
    const perp = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    const dir = new THREE.Vector3()
      .addScaledVector(perp, twig.side * 0.86)
      .addScaledVector(tangent, 0.32)
      .add(new THREE.Vector3(0, twig.lift, 0))
      .normalize();
    const pts = [
      p.clone(),
      p.clone().addScaledVector(dir, twig.len * 0.34),
      p.clone().addScaledVector(dir, twig.len * 0.7).addScaledVector(tangent, twig.len * 0.1).add(new THREE.Vector3(0, twig.len * 0.05, 0.03)),
      p.clone().addScaledVector(dir, twig.len).addScaledVector(tangent, twig.len * 0.16).add(new THREE.Vector3(0, twig.len * 0.12, -0.03)),
    ];
    list.push({
      points: pts.map((v) => [v.x, v.y, v.z]),
      r0: 0.0105,
      r1: 0.0021,
      start: twig.start,
      dur: twig.dur,
      flowers: twig.flowers,
      leaves: twig.leaves,
    });
  });
  return list;
}

const BRANCHES = buildBranches();


export function createBranchBloom({ action, visual, canvasHost, reduced = false }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'branch-bloom-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvasHost.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const CAMERA_FOV = 34;
  const CAMERA_DISTANCE = 10;
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 60);
  camera.position.set(0, 0, CAMERA_DISTANCE);
  camera.lookAt(0, 0, 0);
  let viewW = 0;
  let viewH = 0;
  let viewScale = 106;

  scene.add(new THREE.HemisphereLight(0xfff8ef, 0x5a516d, 1.9));
  const key = new THREE.DirectionalLight(0xfff1dd, 2.8);
  key.position.set(4.5, 6, 5.5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xaaa4ff, 1.65);
  fill.position.set(-5, 1.5, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xd7c7ff, 1.7);
  rim.position.set(-1, 3.5, -4.5);
  scene.add(rim);
  const bloomLight = new THREE.PointLight(0xa9a2ff, 0, 6.5, 2);
  bloomLight.position.set(-0.5, 1.15, 1.4);
  scene.add(bloomLight);

  const branchGroup = new THREE.Group();
  scene.add(branchGroup);

  const tipTexture = glowTexture('255,252,255', '199,187,255');
  const branches = [];
  BRANCHES.forEach((def) => {
    const curve = new THREE.CatmullRomCurve3(
      def.points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
      false,
      'centripetal',
    );
    const geo = makeTubeGeometry(curve, def.r0, def.r1);
    const uGrow = { value: 0 };
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uGrow = uGrow;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aBranchT;\nvarying float vBranchT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBranchT = aBranchT;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGrow;\nvarying float vBranchT;')
        .replace('void main() {', 'void main() {\n  if (vBranchT > uGrow) discard;');
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    branchGroup.add(mesh);

    const tip = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tipTexture,
      color: 0xe8dcff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    tip.scale.set(0.34, 0.34, 1);
    branchGroup.add(tip);

    branches.push({ ...def, curve, mesh, uGrow, tip });
  });

  const flowerGeo = makeFlowerGeometry();
  const flowerMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.02,
    emissive: new THREE.Color('#585397'),
    emissiveIntensity: 0.14,
  });

  const sites = [];
  BRANCHES.forEach((def, branchIndex) => {
    const branch = branches[branchIndex];
    const count = def.flowers;
    for (let i = 0; i < count; i += 1) {
      const t = Math.min(0.98, 0.5 + ((i + rand(-0.35, 0.35)) / Math.max(1, count - 1)) * 0.48);
      const p = branch.curve.getPointAt(t);
      const tangent = branch.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, Z_AXIS).normalize();
      const up = new THREE.Vector3().crossVectors(side, tangent).normalize();
      const around = rand(0, TAU);
      const spread = rand(0.01, 0.075);
      const sitePos = p.clone()
        .addScaledVector(side, Math.cos(around) * spread)
        .addScaledVector(up, Math.sin(around) * spread * 0.75)
        .addScaledVector(Z_AXIS, rand(-0.04, 0.1));
      const bloomAt = def.start + def.dur * t + rand(0.12, 0.46);
      sites.push({ pos: sitePos, bloomAt, branch, t });
    }
  });

  const flowers = [];
  sites.forEach((site) => {
    const amount = 4 + Math.floor(rnd() * 3);
    for (let i = 0; i < amount; i += 1) {
      const offset = new THREE.Vector3(rand(-0.17, 0.17), rand(-0.16, 0.17), rand(-0.12, 0.13));
      const pos = site.pos.clone().add(offset);
      const dir = new THREE.Vector3(rand(-0.95, 0.95), rand(-0.8, 0.85), rand(0.2, 1.1)).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir);
      quat.multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, rand(0, TAU)));
      const scale = rand(0.62, 1.0);
      const phase = rand(0, TAU);
      const bloomAt = site.bloomAt + rand(-0.1, 0.18);
      flowers.push({ pos, quat, scale, phase, bloomAt });
    }
  });

  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowers.length);
  flowerMesh.frustumCulled = false;
  flowerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const white = new THREE.Color('#fff8ff');
  const tints = [white, new THREE.Color('#f1ebff'), new THREE.Color('#e5dcff'), new THREE.Color('#fbf6ff'), new THREE.Color('#ddd4ff')];
  flowers.forEach((f, i) => flowerMesh.setColorAt(i, tints[i % tints.length]));
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  const dummy = new THREE.Object3D();
  const qSway = new THREE.Quaternion();
  const eSway = new THREE.Euler();
  for (let i = 0; i < flowers.length; i += 1) {
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
  }
  branchGroup.add(flowerMesh);

  const budGeo = new THREE.SphereGeometry(0.035, 7, 5);
  const budMat = new THREE.MeshStandardMaterial({
    color: '#7c76b8',
    roughness: 0.72,
    emissive: '#4d477f',
    emissiveIntensity: 0.18,
  });
  const budMesh = new THREE.InstancedMesh(budGeo, budMat, sites.length);
  budMesh.frustumCulled = false;
  budMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sites.forEach((s, i) => {
    const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, new THREE.Vector3(rand(-0.5, 0.5), rand(-0.2, 0.7), rand(0.4, 1)).normalize());
    s.budQuat = q;
    dummy.position.copy(s.pos);
    dummy.quaternion.copy(q);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    budMesh.setMatrixAt(i, dummy.matrix);
  });
  branchGroup.add(budMesh);

  const leafGeo = makeLeafSprayGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0,
    emissive: new THREE.Color('#3e483a'),
    emissiveIntensity: 0.08,
  });
  const leaves = [];
  branches.forEach((branch, branchIndex) => {
    const count = Math.max(2, BRANCHES[branchIndex].leaves);
    for (let i = 0; i < count; i += 1) {
      const t = rand(0.24, 0.88);
      const p = branch.curve.getPointAt(t);
      const tangent = branch.curve.getTangentAt(t).normalize();
      const outward = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
      const sideSign = rnd() < 0.5 ? -1 : 1;
      const stemDir = new THREE.Vector3()
        .addScaledVector(outward, sideSign * 0.62)
        .addScaledVector(tangent, 0.55)
        .add(new THREE.Vector3(0, 0.58, 0))
        .normalize();
      const normalHint = new THREE.Vector3(0, 0, 1);
      normalHint.addScaledVector(stemDir, -normalHint.dot(stemDir));
      if (normalHint.lengthSq() < 0.05) normalHint.set(0, 0, 1);
      normalHint.normalize();
      const right = new THREE.Vector3().crossVectors(stemDir, normalHint).normalize();
      const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, stemDir, normalHint));
      quat.multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, rand(-0.22, 0.22)));
      leaves.push({
        pos: p.clone().addScaledVector(stemDir, 0.012).addScaledVector(outward, sideSign * 0.018),
        quat,
        scale: rand(0.82, 1.3),
        phase: rand(0, TAU),
        revealAt: branch.start + branch.dur * t + 0.08,
      });
    }
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leaves.length);
  leafMesh.frustumCulled = false;
  leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leaves.forEach((leaf, i) => {
    dummy.position.copy(leaf.pos);
    dummy.quaternion.copy(leaf.quat);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);
    const tint = new THREE.Color().setHSL(0.27 + rand(-0.025, 0.025), 0.2 + rand(0, 0.1), 0.64 + rand(0, 0.1));
    leafMesh.setColorAt(i, tint);
  });
  branchGroup.add(leafMesh);

  const petalFallGeo = makePetalGeometry(0.165, 0.08, 0.06);
  petalFallGeo.translate(-0.08, 0, 0);
  const petalFallMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0,
    emissive: new THREE.Color('#5d5896'),
    emissiveIntensity: 0.2,
  });
  const FALL_COUNT = 72;
  const fallMesh = new THREE.InstancedMesh(petalFallGeo, petalFallMat, FALL_COUNT);
  fallMesh.frustumCulled = false;
  fallMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const falling = Array.from({ length: FALL_COUNT }, () => ({ active: false }));
  const fallDummy = new THREE.Object3D();
  for (let i = 0; i < FALL_COUNT; i += 1) {
    fallDummy.scale.setScalar(0);
    fallDummy.updateMatrix();
    fallMesh.setMatrixAt(i, fallDummy.matrix);
  }
  branchGroup.add(fallMesh);

  const haloTexture = glowTexture('255,251,255', '176,166,255');
  const haloMat = new THREE.SpriteMaterial({
    map: haloTexture,
    color: 0xc6bcff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halos = [
    new THREE.Vector3(-1.55, 1.4, -0.35),
    new THREE.Vector3(-2.05, 0.45, -0.4),
    new THREE.Vector3(-0.45, 1.35, -0.35),
  ].map((pos) => {
    const sprite = new THREE.Sprite(haloMat);
    sprite.position.copy(pos);
    sprite.scale.set(2.1, 2.1, 1);
    branchGroup.add(sprite);
    return sprite;
  });

  const sparkleCount = 90;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i += 1) {
    sparklePositions[i * 3] = rand(-2.4, 1.45);
    sparklePositions[i * 3 + 1] = rand(-1.5, 2.2);
    sparklePositions[i * 3 + 2] = rand(-0.3, 0.7);
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    map: glowTexture('255,255,255', '220,205,255'),
    color: 0xf5edff,
    size: 0.052,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  branchGroup.add(sparkles);

  let started = false;
  let bloomed = false;
  let reducedShown = false;
  let running = false;
  let raf = 0;
  let startMs = 0;
  let elapsed = 0;
  let lastFrame = 0;
  let gustStrength = 0;
  let bloomPulse = 0;
  let disposed = false;
  let bloomEndAt = 5;
  let spawnClock = 0;
  let fallCount = 0;

  const hintEl = action.querySelector('[data-branch-hint]');
  const hintTextEl = hintEl?.querySelector('[data-branch-hint-text]');

  function alignBranchToSketch() {
    if (disposed) return;
    const svg = action.querySelector('.start-branch-art svg');
    const canvasRect = canvas.getBoundingClientRect();
    if (!svg || !canvasRect.width || !canvasRect.height) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const toScreen = (x, y) => {
      const pt = svg.createSVGPoint();
      pt.x = x;
      pt.y = y;
      return pt.matrixTransform(ctm);
    };
    const root = toScreen(18, 292);
    const tip = toScreen(218, 22);
    const d0 = new THREE.Vector2(root.x - canvasRect.left, root.y - canvasRect.top);
    const d1 = new THREE.Vector2(tip.x - canvasRect.left, tip.y - canvasRect.top);
    const trunkPoints = BRANCHES[0].points;
    const first = trunkPoints[0];
    const last = trunkPoints[trunkPoints.length - 1];
    const w0 = new THREE.Vector2(first[0], first[1]);
    const w1 = new THREE.Vector2(last[0], last[1]);
    const worldVec = w1.clone().sub(w0);
    const screenVec = d1.clone().sub(d0);
    if (worldVec.lengthSq() < 1e-6 || screenVec.lengthSq() < 1e-6 || !viewScale) return;
    const scale = screenVec.length() / (viewScale * worldVec.length());
    const desiredAngle = -Math.atan2(screenVec.y, screenVec.x);
    const currentAngle = Math.atan2(worldVec.y, worldVec.x);
    const theta = desiredAngle - currentAngle;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const rotated = new THREE.Vector2(w0.x * ct - w0.y * st, w0.x * st + w0.y * ct).multiplyScalar(scale);
    const desiredRoot = new THREE.Vector2(
      (d0.x - canvasRect.width / 2) / viewScale,
      -(d0.y - canvasRect.height / 2) / viewScale,
    );
    branchGroup.rotation.z = theta;
    branchGroup.scale.setScalar(scale);
    branchGroup.position.set(desiredRoot.x - rotated.x, desiredRoot.y - rotated.y, 0);
  }

  function fit() {
    if (disposed) return;
    const w = Math.max(1, canvasHost.clientWidth);
    const h = Math.max(1, canvasHost.clientHeight);
    viewW = w;
    viewH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = CAMERA_FOV;
    camera.position.set(0, 0, CAMERA_DISTANCE);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    viewScale = h / (2 * CAMERA_DISTANCE * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)));
    alignBranchToSketch();
    if (reducedShown) renderScene();
  }

  function spawnPetal(power = 1) {
    if (!bloomed && !reducedShown) return;
    const slot = falling.find((p) => !p.active);
    if (!slot) return;
    const site = sites[Math.floor(Math.random() * sites.length)];
    slot.active = true;
    slot.age = 0;
    slot.life = rand(4.5, 8.5);
    slot.pos = site.pos.clone().add(new THREE.Vector3(rand(-0.12, 0.12), rand(-0.1, 0.1), rand(-0.05, 0.12)));
    slot.vel = new THREE.Vector3(rand(-0.16, 0.28) * power, rand(-0.05, 0.2), rand(-0.02, 0.1));
    slot.quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, TAU), rand(0, TAU), rand(0, TAU)));
    slot.spin = new THREE.Vector3(rand(-1.5, 1.5), rand(-1.8, 1.8), rand(-1.2, 1.2));
    slot.scale = rand(0.7, 1.35);
    slot.phase = rand(0, TAU);
    fallCount += 1;
  }

  function gust(count = 30) {
    if (!started) return;
    gustStrength = 1;
    bloomPulse = 1;
    for (let i = 0; i < count; i += 1) spawnPetal(rand(1.2, 2.1));
    if (bloomed) {
      action.classList.add('is-gusting');
      window.setTimeout(() => action.classList.remove('is-gusting'), 900);
    }
  }

  function updateFlowers(dt, now) {
    const gust = gustStrength;
    for (let i = 0; i < flowers.length; i += 1) {
      const f = flowers[i];
      const p = clamp01((elapsed - f.bloomAt) / 1.1);
      if (p <= 0) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const open = easeOutBack(p);
      const sway = Math.sin(now * 0.0011 + f.phase) * 0.035 + Math.sin(now * 0.0018 + f.phase * 1.7) * 0.018;
      eSway.set(
        Math.sin(now * 0.0009 + f.phase) * 0.035 * (1 + gust * 1.4),
        sway * (1 + gust * 1.8),
        Math.sin(now * 0.0013 + f.phase * 0.7) * 0.03 * (1 + gust * 1.2),
      );
      qSway.setFromEuler(eSway);
      dummy.position.copy(f.pos);
      if (gust > 0.01) dummy.position.x += Math.sin(now * 0.002 + f.phase) * 0.04 * gust;
      dummy.quaternion.copy(f.quat).multiply(qSway);
      dummy.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, (1 - easeOut(p)) * 0.85));
      dummy.scale.setScalar(f.scale * Math.max(0, open) * (1 + gust * 0.02));
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(i, dummy.matrix);
    }
    flowerMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < sites.length; i += 1) {
      const s = sites[i];
      const before = clamp01((s.bloomAt - elapsed) / 0.7);
      const grow = smooth((elapsed - s.branch.start - 0.1) / 0.6);
      const bloom = smooth((elapsed - s.bloomAt) / 0.36);
      const scale = Math.max(0, grow) * (0.7 + before * 0.4) * (1 - bloom);
      if (scale <= 0.001) {
        dummy.scale.setScalar(0);
      } else {
        dummy.position.copy(s.pos);
        dummy.quaternion.copy(s.budQuat);
        dummy.scale.set(0.85, 1.35, 0.85).multiplyScalar(scale);
      }
      dummy.updateMatrix();
      budMesh.setMatrixAt(i, dummy.matrix);
    }
    budMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < leaves.length; i += 1) {
      const leaf = leaves[i];
      const p = smooth((elapsed - leaf.revealAt) / 0.6);
      if (p <= 0) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        leafMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const sway = Math.sin(now * 0.0008 + leaf.phase) * 0.035 * (1 + gust * 1.2);
      qSway.setFromEuler(eSway.set(0, sway, sway * 0.55));
      dummy.position.copy(leaf.pos);
      dummy.quaternion.copy(leaf.quat).multiply(qSway);
      dummy.scale.setScalar(leaf.scale * p);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
  }

  function updateFalling(dt, now) {
    if (!bloomed && !reducedShown) return;
    if (bloomed) spawnClock += dt;
    if (bloomed && spawnClock > 0.32 && fallCount < 28) {
      spawnClock = 0;
      spawnPetal(0.85);
    }
    for (let i = 0; i < falling.length; i += 1) {
      const p = falling[i];
      if (!p.active) continue;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.active = false;
        fallCount = Math.max(0, fallCount - 1);
        fallDummy.scale.setScalar(0);
        fallDummy.updateMatrix();
        fallMesh.setMatrixAt(i, fallDummy.matrix);
        continue;
      }
      p.vel.y -= 0.16 * dt;
      p.vel.x += Math.sin(now * 0.0009 + p.phase) * 0.06 * dt;
      p.vel.z += Math.sin(now * 0.0011 + p.phase * 1.3) * 0.03 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p.spin.x * dt, p.spin.y * dt, p.spin.z * dt)));
      const fade = smooth(t / 0.16) * (1 - smooth((t - 0.74) / 0.3));
      fallDummy.position.copy(p.pos);
      fallDummy.quaternion.copy(p.quat);
      fallDummy.scale.setScalar(p.scale * fade);
      fallDummy.updateMatrix();
      fallMesh.setMatrixAt(i, fallDummy.matrix);
    }
    fallMesh.instanceMatrix.needsUpdate = true;
  }

  function updateBranches(dt) {
    branches.forEach((b) => {
      const raw = clamp01((elapsed - b.start) / b.dur);
      const grow = smooth(raw);
      b.uGrow.value = grow;
      if (grow > 0 && grow < 1) {
        const p = b.curve.getPointAt(grow);
        b.tip.position.copy(p);
        b.tip.material.opacity = 0.82 * (1 - Math.abs(grow - 0.5) * 0.6);
        const t = performance.now() * 0.004;
        b.tip.scale.setScalar(0.32 + Math.sin(t + b.start * 4) * 0.035);
      } else {
        b.tip.material.opacity = 0;
      }
    });
  }

  function finishBloom() {
    if (bloomed) return;
    bloomed = true;
    action.classList.add('is-bloomed');
    action.setAttribute('aria-label', '再碰一下枝条，让蓝花楹落一场花瓣');
    if (hintTextEl) hintTextEl.textContent = '再碰一下 · 花瓣会落下';
    for (let i = 0; i < 26; i += 1) spawnPetal(rand(1.1, 1.8));
  }

  function renderScene() {
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (!running || disposed) return;
    const dt = Math.min(0.033, (now - (lastFrame || now)) / 1000 || 0.016);
    lastFrame = now;
    elapsed = (now - startMs) / 1000;
    gustStrength += (0 - gustStrength) * Math.min(1, dt * 1.4);
    bloomPulse *= Math.exp(-dt * 1.8);

    updateBranches(dt);
    updateFlowers(dt, now);
    updateFalling(dt, now);

    const h = 0.18 + bloomPulse * 0.12;
    haloMat.opacity += (h - haloMat.opacity) * Math.min(1, dt * 2);
    haloMat.rotation += dt * 0.03;
    sparkleMat.opacity += ((bloomed || reducedShown ? 0.52 : 0) - sparkleMat.opacity) * Math.min(1, dt * 1.6);
    sparkleMat.size = 0.05 + Math.sin(now * 0.0012) * 0.008;
    bloomLight.intensity += ((bloomed ? 1.1 : 0.2) - bloomLight.intensity) * Math.min(1, dt * 1.2);

    if (!bloomed && elapsed > bloomEndAt - 1.1) {
      bloomLight.intensity = Math.max(bloomLight.intensity, 0.8);
    }
    if (!bloomed && elapsed >= bloomEndAt) finishBloom();

    renderScene();
    raf = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (running || disposed) return;
    running = true;
    lastFrame = 0;
    raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function showFullBloom() {
    reducedShown = true;
    elapsed = 10;
    branches.forEach((b) => { b.uGrow.value = 1; b.tip.material.opacity = 0; });
    for (let i = 0; i < flowers.length; i += 1) {
      const f = flowers[i];
      dummy.position.copy(f.pos);
      dummy.quaternion.copy(f.quat);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(i, dummy.matrix);
    }
    flowerMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < sites.length; i += 1) {
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      budMesh.setMatrixAt(i, dummy.matrix);
    }
    budMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < leaves.length; i += 1) {
      dummy.position.copy(leaves[i].pos);
      dummy.quaternion.copy(leaves[i].quat);
      dummy.scale.setScalar(leaves[i].scale);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
    haloMat.opacity = 0.26;
    sparkleMat.opacity = 0.46;
    bloomLight.intensity = 1.1;
    finishBloom();
    renderScene();
  }

  function trigger() {
    if (disposed) return;
    if (started) {
      if (bloomed) gust(34);
      return;
    }
    started = true;
    action.classList.add('is-active');
    visual.classList.add('is-active');
    if (reduced) {
      showFullBloom();
      return;
    }
    startMs = performance.now();
    elapsed = 0;
    bloomEndAt = Math.max(...flowers.map((f) => f.bloomAt)) + 0.55;
    startLoop();
  }

  function onVisibility() {
    if (document.hidden) stopLoop();
    else if (started && !reduced && !disposed) {
      lastFrame = 0;
      startLoop();
    }
  }

  const resizeObserver = new ResizeObserver(() => fit());
  resizeObserver.observe(canvasHost);
  document.addEventListener('visibilitychange', onVisibility);
  fit();
  renderer.render(scene, camera);

  return {
    trigger,
    gust,
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      branchGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      tipTexture.dispose();
      haloTexture.dispose();
      if (sparkleMat.map) sparkleMat.map.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}