export const STRIP_N = 12;

function applyProgress(t, stage, curlEl, strips, n) {
  const th = Math.PI * t;
  const beta = 0.6 * Math.sin(Math.PI * t);
  const tt = th + beta;
  const td = (2 * beta) / n;
  const deg = 180 / Math.PI;
  stage.style.setProperty('--tt', `${(tt * deg).toFixed(2)}deg`);
  stage.style.setProperty('--td', `${(td * deg).toFixed(3)}deg`);
  stage.style.setProperty('--shade', Math.sin(Math.PI * t).toFixed(3));
  for (let i = 0; i < strips.length; i += 1) {
    const l1 = Math.abs(Math.cos(tt - i * td));
    const l2 = Math.abs(Math.cos(tt - (i + 1) * td));
    const strip = strips[i].style;
    strip.setProperty('--lit', l1.toFixed(3));
    strip.setProperty('--a1', ((1 - l1) * 0.78).toFixed(3));
    strip.setProperty('--a2', ((1 - l2) * 0.78).toFixed(3));
  }
  curlEl.style.setProperty('--progress', String(t));
}

export function createStripCurl({
  fromUrl,
  toUrl,
  width,
  height,
  dir = 1,
  n = STRIP_N,
  showUnder = true,
  perspective = Math.round(width * 1.94),
}) {
  const next = dir > 0;
  const stage = document.createElement('div');
  stage.className = `jl-curl-stage ${next ? 'next' : 'prev'}`;
  stage.setAttribute('aria-hidden', 'true');
  stage.style.inset = 'auto';
  stage.style.left = '0';
  stage.style.top = '0';
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.style.perspective = `${perspective}px`;
  stage.style.setProperty('--bw', `${width}px`);
  stage.style.setProperty('--span', '0.5');
  stage.style.setProperty('--n', String(n));
  stage.innerHTML = '<div class="jl-curl-under"></div><div class="jl-curl-cast"></div><div class="jl-curl-gutter"></div><div class="jl-curl"></div>';

  const under = stage.querySelector('.jl-curl-under');
  const curlEl = stage.querySelector('.jl-curl');
  curlEl.classList.add(next ? 'next' : 'prev');

  if (showUnder) {
    const pageW = width / 2;
    [
      { cls: 'left', url: next ? fromUrl : toUrl, pos: 0 },
      { cls: 'right', url: next ? toUrl : fromUrl, pos: -pageW },
    ].forEach((half) => {
      const el = document.createElement('span');
      el.className = `jl-curl-half ${half.cls}`;
      el.style.backgroundImage = `url("${half.url}")`;
      el.style.backgroundSize = `${width}px ${height}px`;
      el.style.backgroundPosition = `${half.pos}px 0`;
      under.appendChild(el);
    });
  } else {
    under.remove();
  }

  const pageW = width / 2;
  const sw = pageW / n;
  const gut = pageW;
  const strips = [];
  let host = curlEl;
  for (let i = 0; i < n; i += 1) {
    const strip = document.createElement('div');
    strip.className = 'jl-strip';
    const front = document.createElement('div');
    front.className = 'jl-face front';
    const back = document.createElement('div');
    back.className = 'jl-face back';
    const a = -(gut + i * sw);
    const b = (i + 1) * sw - gut;
    front.style.backgroundImage = `url("${fromUrl}")`;
    front.style.backgroundPositionX = `${next ? a : b}px`;
    back.style.backgroundImage = `url("${toUrl}")`;
    back.style.backgroundPositionX = `${next ? b : a}px`;
    const fsh = document.createElement('span');
    fsh.className = 'jl-sh';
    const fgl = document.createElement('span');
    fgl.className = 'jl-gl';
    const bsh = document.createElement('span');
    bsh.className = 'jl-sh';
    const bgl = document.createElement('span');
    bgl.className = 'jl-gl';
    front.append(fsh, fgl);
    back.append(bsh, bgl);
    strip.append(front, back);
    if (i === n - 1) strip.classList.add('edge');
    host.appendChild(strip);
    host = strip;
    strips.push(strip);
  }

  return {
    stage,
    strips,
    setProgress(t) {
      applyProgress(Math.max(0, Math.min(1, t)), stage, curlEl, strips, n);
    },
  };
}