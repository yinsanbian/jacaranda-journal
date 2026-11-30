import '../styles/cover-open.css';

const SPINE_IDS = ['classic', 'minimal', 'ribbon', 'botanical', 'stitch'];

function hardwareMarkup(style, binding) {
  const parts = [];
  if (binding === 'rings') {
    parts.push(`<span class="cover-open-rings">${Array.from({ length: 6 }, (_, i) => `<span class="cover-open-ring" style="--i:${i}"></span>`).join('')}</span>`);
  }
  if (binding === 'stitch' || style === 'stitch') {
    parts.push(`<span class="cover-open-stitches">${Array.from({ length: 8 }, (_, i) => `<span class="cover-open-stitch" style="--i:${i}"></span>`).join('')}</span>`);
  }
  return parts.join('');
}

export function createCoverOpening({ underEl, textures, meta = {}, coverRect }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const ratio = textures.h / textures.w;
  const bw = Math.round(Math.min(430, vw * 0.44, (vh * 0.72) / ratio));
  const bh = Math.round(bw * ratio);
  const u = Number((bw / 640).toFixed(3));
  const style = SPINE_IDS.includes(meta.spineStyle)
    ? meta.spineStyle
    : (meta.binding === 'stitch' ? 'stitch' : meta.binding === 'none' ? 'minimal' : 'classic');
  const binding = ['rings', 'stitch', 'none'].includes(meta.binding) ? meta.binding : 'rings';

  const overlay = document.createElement('div');
  overlay.className = 'cover-open-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.setProperty('--bw', `${bw}px`);
  overlay.style.setProperty('--bh', `${bh}px`);
  overlay.style.setProperty('--u', String(u));
  overlay.style.setProperty('--book-cover', meta.coverColor || '#8C90CB');

  overlay.innerHTML = `
    <span class="cover-open-glow"></span>
    <div class="cover-open-stage">
      <div class="cover-open-grow">
        <span class="cover-open-shadow"></span>
        <div class="cover-open-book">
          <span class="cover-open-board"></span>
          <div class="cover-open-page">${underEl ? underEl.outerHTML : ''}</div>
          <span class="cover-open-pageblock"></span>
        </div>
        <div class="cover-open-spine" data-spine="${style}" data-hardware="${binding}">
          <span class="cover-open-spine-strip"></span>
          ${hardwareMarkup(style, binding)}
        </div>
        <div class="cover-open-paper"></div>
      </div>
    </div>
  `;

  const clone = overlay.querySelector('.start-book-under');
  if (clone) {
    clone.style.transform = 'none';
    const shade = clone.querySelector('.under-shade');
    if (shade) shade.style.opacity = '0';
  }

  const grow = overlay.querySelector('.cover-open-grow');
  const book = overlay.querySelector('.cover-open-book');
  const rings = overlay.querySelector('.cover-open-rings');
  const fadeRings = Boolean(rings) && style !== 'classic';
  const s0 = Math.max(0.12, Math.min(1.6, (coverRect.width || textures.w) / bw));
  const cx = coverRect.left + coverRect.width / 2;
  const cy = coverRect.top + coverRect.height / 2;
  grow.style.transformOrigin = '75% 50%';
  grow.style.transform = `translate(${cx - (vw / 2 + bw / 2)}px, ${cy - vh / 2}px) scale(${s0})`;

  document.body.appendChild(overlay);

  let started = false;
  return {
    overlay,
    grow,
    paperParent: overlay.querySelector('.cover-open-paper'),
    size: { w: bw, h: bh },
    reveal() {
      overlay.classList.add('is-revealed');
    },
    start() {
      if (started) return;
      started = true;
      requestAnimationFrame(() => {
        grow.style.transform = 'none';
      });
    },
    attachDomCover(coverEl) {
      if (!coverEl) return null;
      const holder = document.createElement('div');
      holder.className = 'cover-open-domcover';
      const clone = coverEl.cloneNode(true);
      clone.classList.add('is-open-clone');
      clone.querySelectorAll('.cover-rings, .cover-stitch').forEach((node) => node.remove());
      holder.appendChild(clone);
      grow.insertBefore(holder, overlay.querySelector('.cover-open-spine'));
      return {
        setProgress(value) {
          const p = Math.max(0, Math.min(1, value));
          clone.style.transform = `rotateY(${(-180 * p).toFixed(2)}deg)`;
        },
        dispose() {
          holder.remove();
        },
      };
    },
    setProgress(value) {
      const p = Math.max(0, Math.min(1, value));
      book.style.opacity = String(Math.max(0, Math.min(1, (p - 0.02) / 0.18)));
      if (fadeRings) rings.style.opacity = String(Math.max(0, Math.min(1, 1 - (p - 0.04) / 0.24)));
    },
    dispose() {
      overlay.remove();
    },
  };
}