import * as THREE from 'three';

const PI = Math.PI;

const pageVertex = `
  uniform float uT;
  uniform float uPageW;
  uniform float uH;
  uniform float uDir;
  uniform float uLift;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vTheta;

  void main() {
    vUv = uv;
    float s = uv.x;
    float a = ${PI.toFixed(8)} * uT + 0.6 * sin(${PI.toFixed(8)} * uT);
    float b = 1.2 * sin(${PI.toFixed(8)} * uT);
    float xc;
    float zc;
    if (abs(b) > 0.0001) {
      xc = uPageW * (sin(a) - sin(a - b * s)) / b;
      zc = uPageW * (cos(a - b * s) - cos(a)) / b;
    } else {
      xc = uPageW * s * cos(a);
      zc = uPageW * s * sin(a);
    }
    float dir = uDir >= 0.0 ? 1.0 : -1.0;
    float x = dir * xc;
    float z = zc + uLift;
    vTheta = a - b * s;
    vNormal = normalize(vec3(-sin(vTheta) * dir, 0.0, cos(vTheta)));
    vec3 pos = vec3(x, (uv.y - 0.5) * uH, z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const pageFragment = `
  uniform sampler2D uFront;
  uniform sampler2D uBack;
  uniform sampler2D uGrain;
  uniform float uDir;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vTheta;

  void main() {
    bool faceFront = gl_FrontFacing;
    float frontU = uDir >= 0.0 ? vUv.x : 1.0 - vUv.x;
    float backU = uDir >= 0.0 ? 1.0 - vUv.x : vUv.x;
    vec2 sampleUv = vec2(faceFront ? frontU : backU, vUv.y);
    vec4 tex;
    if (faceFront) {
      tex = texture2D(uFront, sampleUv);
    } else {
      tex = texture2D(uBack, sampleUv);
    }
    if (tex.a < 0.01) discard;

    vec3 n = normalize(vNormal);
    if (!faceFront) n = -n;
    float grain = texture2D(uGrain, vUv * vec2(7.0, 9.0)).r;
    n = normalize(n + vec3(grain - 0.5, grain - 0.5, 0.0) * 0.045);

    vec3 light = normalize(vec3(-0.38, 0.5, 0.86));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfDir = normalize(light + viewDir);
    float diff = clamp(dot(n, light), 0.0, 1.0);
    float spec = pow(clamp(dot(n, halfDir), 0.0, 1.0), 28.0) * 0.055;
    float fold = 1.0 - abs(cos(vTheta));

    vec3 col = tex.rgb;
    col *= 0.9 + 0.12 * grain;
    col *= 0.82 + 0.24 * diff;
    col *= 1.0 - fold * 0.13;
    col += spec;
    col *= 0.94 + 0.06 * clamp(n.z, 0.0, 1.0);

    float edge = smoothstep(0.982, 1.0, vUv.x);
    col = mix(col, vec3(0.965, 0.945, 0.885), edge * 0.42);
    if (vUv.x > 0.996) col *= 0.92;
    if (!faceFront) col *= 0.95;

    gl_FragColor = vec4(col, tex.a);
    #include <colorspace_fragment>
  }
`;

const underVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const underFragment = `
  uniform sampler2D uTex;
  uniform sampler2D uGrain;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTex, vUv);
    float grain = texture2D(uGrain, vUv * vec2(7.0, 9.0)).r;
    vec3 light = normalize(vec3(-0.38, 0.5, 0.86));
    float diff = clamp(light.z, 0.0, 1.0);
    vec3 col = tex.rgb * (0.93 + 0.08 * grain) * (0.94 + 0.08 * diff);
    gl_FragColor = vec4(col, tex.a);
    #include <colorspace_fragment>
  }
`;

const shadowFragment = `
  uniform float uShade;
  uniform float uCover;
  varying vec2 vUv;

  void main() {
    float x = vUv.x;
    if (uCover > 0.5 && x < 0.5) discard;
    float center = uCover > 0.5 ? 0.56 : 0.5;
    float d = abs(x - center);
    float band = exp(-d * d * 26.0);
    float mask = smoothstep(0.02, 0.14, vUv.y) * (1.0 - smoothstep(0.86, 0.98, vUv.y));
    float alpha = uShade * band * mask * (uCover > 0.5 ? 0.52 : 0.62);
    gl_FragColor = vec4(0.14, 0.1, 0.06, alpha);
  }
`;

function makeGrainTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const data = ctx.createImageData(size, size);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = 118 + Math.random() * 70;
    data.data[i] = v;
    data.data[i + 1] = v;
    data.data[i + 2] = v;
    data.data[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#6f6657';
  for (let i = 0; i < 90; i += 1) {
    ctx.beginPath();
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.random() * 30 - 15, y + 20, x + Math.random() * 40 - 20, y + Math.random() * 60);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export async function createPaperEngine({ parent, layoutWidth, layoutHeight, mode = 'page' }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'paper-turn-canvas';
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:20;display:none;';
  parent.appendChild(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    canvas.remove();
    throw err;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(layoutWidth, layoutHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;

  const scene = new THREE.Scene();
  const distance = layoutWidth * 1.94;
  const fov = (2 * Math.atan((layoutHeight / 2) / distance) * 180) / PI;
  const camera = new THREE.PerspectiveCamera(fov, layoutWidth / layoutHeight, 1, distance * 2.2);
  camera.position.set(0, 0, distance);
  camera.lookAt(0, 0, 0);

  const pageW = layoutWidth / 2;
  const grain = makeGrainTexture();
  const texLoader = new THREE.TextureLoader();
  const textureCache = new Map();

  const underGeometry = mode === 'page' ? new THREE.PlaneGeometry(pageW, layoutHeight) : null;
  const underMaterials = [];
  if (mode === 'page') {
    for (let i = 0; i < 2; i += 1) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTex: { value: null }, uGrain: { value: grain } },
        vertexShader: underVertex,
        fragmentShader: underFragment,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      });
      const mesh = new THREE.Mesh(underGeometry, mat);
      mesh.position.set(i === 0 ? -pageW / 2 : pageW / 2, 0, 0);
      mesh.renderOrder = 0;
      mesh.frustumCulled = false;
      scene.add(mesh);
      underMaterials.push({ mat, mesh });
    }
  }

  const leafUniforms = {
    uT: { value: 0 },
    uPageW: { value: pageW },
    uH: { value: layoutHeight },
    uDir: { value: 1 },
    uLift: { value: 6 },
    uFront: { value: null },
    uBack: { value: null },
    uGrain: { value: grain },
  };
  const leafMaterial = new THREE.ShaderMaterial({
    uniforms: leafUniforms,
    vertexShader: pageVertex,
    fragmentShader: pageFragment,
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: true,
    depthWrite: true,
    alphaTest: 0.01,
    toneMapped: false,
  });
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 128, 8), leafMaterial);
  leaf.frustumCulled = false;
  leaf.renderOrder = 2;
  scene.add(leaf);

  const shadowUniforms = {
    uShade: { value: 0 },
    uCover: { value: mode === 'cover' ? 1 : 0 },
  };
  const shadowMaterial = new THREE.ShaderMaterial({
    uniforms: shadowUniforms,
    vertexShader: underVertex,
    fragmentShader: shadowFragment,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(layoutWidth, layoutHeight), shadowMaterial);
  shadow.position.z = 0.6;
  shadow.renderOrder = 1;
  shadow.frustumCulled = false;
  scene.add(shadow);

  let visible = false;
  let disposed = false;

  async function loadTexture(url) {
    if (!url) return null;
    if (textureCache.has(url)) return textureCache.get(url);
    const texture = await texLoader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    textureCache.set(url, texture);
    return texture;
  }

  async function show({ front, back, underLeft, underRight, dir = 1 }) {
    if (disposed) throw new Error('Paper engine disposed');
    const [frontTex, backTex, leftTex, rightTex] = await Promise.all([
      loadTexture(front),
      loadTexture(back),
      mode === 'page' ? loadTexture(underLeft) : Promise.resolve(null),
      mode === 'page' ? loadTexture(underRight) : Promise.resolve(null),
    ]);
    if (disposed) throw new Error('Paper engine disposed');
    leafUniforms.uFront.value = frontTex;
    leafUniforms.uBack.value = backTex;
    leafUniforms.uDir.value = dir >= 0 ? 1 : -1;
    leafUniforms.uT.value = 0;
    if (mode === 'page') {
      underMaterials[0].mat.uniforms.uTex.value = leftTex;
      underMaterials[1].mat.uniforms.uTex.value = rightTex;
    }
    shadowUniforms.uShade.value = 0;
    canvas.style.display = 'block';
    visible = true;
    renderer.render(scene, camera);
  }

  function setProgress(t) {
    if (!visible || disposed) return;
    const next = clamp01(t);
    leafUniforms.uT.value = next;
    shadowUniforms.uShade.value = Math.sin(PI * next);
    renderer.render(scene, camera);
  }

  function hide() {
    visible = false;
    canvas.style.display = 'none';
  }

  function clearTextures() {
    textureCache.forEach((texture) => texture.dispose());
    textureCache.clear();
    leafUniforms.uFront.value = null;
    leafUniforms.uBack.value = null;
    if (mode === 'page') {
      underMaterials[0].mat.uniforms.uTex.value = null;
      underMaterials[1].mat.uniforms.uTex.value = null;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTextures();
    if (underGeometry) underGeometry.dispose();
    leaf.geometry.dispose();
    leafMaterial.dispose();
    shadow.geometry.dispose();
    shadowMaterial.dispose();
    grain.dispose();
    renderer.dispose();
    canvas.remove();
  }

  return {
    canvas,
    show,
    setProgress,
    hide,
    clearTextures,
    dispose,
    mode,
  };
}