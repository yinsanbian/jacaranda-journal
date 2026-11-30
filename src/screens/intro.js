import { wait } from '../core/utils.js';
import { getSettings } from '../core/store.js';

const FALL_IMAGES = [1, 2, 3, 4].map((n) => `/assets/petals/petal-${n}.png`);
const CHIME_SRC = '/assets/intro/chime.webp';

function fallMarkup() {
  let html = '';
  for (let i = 0; i < 16; i += 1) {
    const size = (9 + Math.random() * 21).toFixed(1);
    const left = (Math.random() * 104 - 4).toFixed(1);
    const duration = (13 + Math.random() * 12).toFixed(1);
    const delay = (-Math.random() * 24).toFixed(1);
    const drift = (5 + Math.random() * 13).toFixed(1);
    const opacity = (0.2 + Math.random() * 0.38).toFixed(2);
    html += `<img class="intro-petallet" src="${FALL_IMAGES[i % 4]}" alt="" draggable="false"
      style="--l:${left}%;--s:${size}px;--d:${duration}s;--delay:${delay}s;--drift:${drift}vw;--o:${opacity}" />`;
  }
  return html;
}

function chimeMarkup() {
  const mesh = [0, 1, 2, 3]
    .map((i) => `<img class="chime-part chime-mesh chime-mesh-${i}" src="${CHIME_SRC}" alt="" draggable="false" />`)
    .join('');
  return `
    <span class="chime-figure" aria-hidden="true">
      <span class="chime-cord-ext"></span>
      <span class="chime-stack">
        <img class="chime-part chime-bell" src="${CHIME_SRC}" alt="" draggable="false" />
        <span class="bookmark-mesh">${mesh}</span>
      </span>
    </span>`;
}


let audioCtx = null;

function playChimeSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime + 0.02;

    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(0.5, t0 + 0.014);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.7);
    master.connect(audioCtx.destination);

    [1567.98, 1975.53, 2637.02, 3135.96, 3951.07].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * (1 + (Math.random() - 0.5) * 0.0022);
      const gain = audioCtx.createGain();
      const start = t0 + i * 0.009;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.17 / (1 + i * 0.62), start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.05 - i * 0.18);
      const pan = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = (i - 2) * 0.18;
        osc.connect(gain).connect(pan).connect(master);
      } else {
        osc.connect(gain).connect(master);
      }
      osc.start(start);
      osc.stop(start + 2.3);
    });

    const len = Math.floor(audioCtx.sampleRate * 0.05);
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 6;
    const tick = audioCtx.createBufferSource();
    tick.buffer = buffer;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 7400;
    bp.Q.value = 0.85;
    const tickGain = audioCtx.createGain();
    tickGain.gain.value = 0.34;
    tick.connect(bp).connect(tickGain).connect(master);
    tick.start(t0);

    const body = audioCtx.createOscillator();
    body.type = 'triangle';
    body.frequency.value = 783.99;
    const bodyGain = audioCtx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t0);
    bodyGain.gain.exponentialRampToValueAtTime(0.06, t0 + 0.02);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
    body.connect(bodyGain).connect(master);
    body.start(t0);
    body.stop(t0 + 1.4);
  } catch (err) {
    console.warn('[intro] chime audio unavailable', err);
  }
}

export function playIntro({ onReveal } = {}) {
  return new Promise((resolve) => {
    if (document.querySelector('.intro')) {
      resolve();
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || Boolean(getSettings()?.reducedMotion);

    const root = document.createElement('div');
    root.className = 'intro';
    if (new URLSearchParams(window.location.search).has('introMesh')) {
      root.classList.add('show-mesh');
    }
    root.innerHTML = `
      <div class="intro-bg" aria-hidden="true">
        <span class="intro-glow intro-glow-a"></span>
        <span class="intro-glow intro-glow-b"></span>
      </div>
      <div class="intro-fall" aria-hidden="true">${fallMarkup()}</div>
      <div class="intro-stage">
        <span class="chime-halo" aria-hidden="true"></span>
        <button class="chime" type="button" data-chime aria-label="轻触风铃，进入手帐">
          ${chimeMarkup()}
        </button>
        <p class="chime-hint" aria-hidden="true"><span>轻触风铃</span><em>TAP THE CHIME</em></p>
      </div>
    `;
    document.body.appendChild(root);
    document.body.classList.add('is-intro');
    const appEl = document.getElementById('app');
    appEl?.setAttribute('inert', '');

    const chime = root.querySelector('[data-chime]');
    let started = false;
    let finished = false;
    let ringRaf = 0;

    const stopRing = () => {
      if (ringRaf) cancelAnimationFrame(ringRaf);
      ringRaf = 0;
    };

    const startRing = () => {
      stopRing();
      const t0 = performance.now();
      const loop = (now) => {
        const t = (now - t0) / 1000;
        const angle = -3.3 * Math.exp(-t / 1.2) * Math.sin(4.4 * t)
          - 0.45 * Math.exp(-t / 0.55) * Math.sin(9.3 * t + 0.4);
        const x = 1.4 * Math.exp(-t / 1.1) * Math.sin(4.4 * t + 0.12);
        chime.style.transform = `translateX(${x.toFixed(2)}px) rotate(${angle.toFixed(3)}deg)`;
        if (t < 3.2) {
          ringRaf = requestAnimationFrame(loop);
        } else {
          ringRaf = 0;
          chime.style.transform = '';
        }
      };
      ringRaf = requestAnimationFrame(loop);
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      stopRing();
      chime.style.transform = '';
      root.classList.add('is-gone');
      window.setTimeout(() => {
        document.body.classList.remove('is-intro');
        appEl?.removeAttribute('inert');
        root.remove();
        resolve();
      }, 260);
    };

    const begin = async () => {
      if (started) return;
      started = true;
      root.classList.add('is-ringing');
      playChimeSound();
      chime.setAttribute('aria-pressed', 'true');

      if (reduce) {
        await wait(180);
        try {
          onReveal?.();
        } catch (err) {
          console.warn('[intro] reveal failed', err);
        }
        root.classList.add('is-revealing');
        await wait(450);
        finish();
        return;
      }

      startRing();
      try {
        onReveal?.();
      } catch (err) {
        console.warn('[intro] reveal failed', err);
      }

      await wait(1400);
      root.classList.add('is-revealing');
      await wait(650);
      stopRing();
      chime.style.transform = '';
      finish();
    };

    chime.addEventListener('click', begin);
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !started) begin();
    });
  });
}