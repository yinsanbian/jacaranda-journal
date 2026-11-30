import { captureElementTexture } from '../core/exporter.js';
import { createStripCurl } from './stripCurl.js';

const cache = new Map();

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function buildTextures(coverEl, insideEl) {
  const w = Math.max(120, Math.round(coverEl.offsetWidth || coverEl.getBoundingClientRect().width));
  const h = Math.max(160, Math.round(coverEl.offsetHeight || coverEl.getBoundingClientRect().height));
  if (!w || !h || !insideEl) return null;

  const [frontUrl, insideUrl] = await Promise.all([
    captureElementTexture(coverEl, {
      width: w,
      height: h,
      scale: 2,
      prepare: (clone) => {
        clone.querySelectorAll('.cover-inside').forEach((node) => node.remove());
        clone.querySelectorAll('.cover-rings, .cover-stitch').forEach((node) => node.remove());
      },
    }),
    captureElementTexture(insideEl, {
      width: w,
      height: h,
      scale: 2,
      prepare: (clone) => {
        clone.style.transform = 'none';
        clone.style.backfaceVisibility = 'visible';
        clone.style.webkitBackfaceVisibility = 'visible';
        clone.style.borderRadius = '14px 4px 4px 14px';
      },
    }),
  ]);
  if (!frontUrl || !insideUrl) return null;

  const [front, inside] = await Promise.all([loadImage(frontUrl), loadImage(insideUrl)]);
  const canvasFrom = document.createElement('canvas');
  canvasFrom.width = w * 4;
  canvasFrom.height = h * 2;
  const fromCtx = canvasFrom.getContext('2d');
  fromCtx.drawImage(front, w * 2, 0, w * 2, h * 2);

  const canvasTo = document.createElement('canvas');
  canvasTo.width = w * 4;
  canvasTo.height = h * 2;
  const toCtx = canvasTo.getContext('2d');
  toCtx.drawImage(inside, 0, 0, w * 2, h * 2);

  const from = canvasFrom.toDataURL('image/png');
  const to = canvasTo.toDataURL('image/png');
  await Promise.all([loadImage(from), loadImage(to)]);
  return {
    w,
    h,
    from,
    to,
    front: frontUrl,
    inside: insideUrl,
  };
}

export function getCoverCurl(article, coverEl, key) {
  if (!article || !coverEl) return Promise.resolve(null);
  if (cache.has(key)) return cache.get(key);
  const insideEl = coverEl.querySelector('.cover-inside');
  const task = buildTextures(coverEl, insideEl).catch((err) => {
    console.warn('[cover-curl] texture failed', err);
    cache.delete(key);
    return null;
  });
  cache.set(key, task);
  return task;
}

export function prefetchCoverCurl(article, coverEl, key) {
  getCoverCurl(article, coverEl, key);
}

export function clearCoverCurlCache() {
  cache.clear();
}

export function buildCoverCurlStage(textures, options = {}) {
  if (!textures) return null;
  const { from, to } = textures;
  const width = options.width || textures.w * 2;
  const height = options.height || textures.h;
  const { stage, setProgress } = createStripCurl({
    fromUrl: from,
    toUrl: to,
    width,
    height,
    dir: 1,
    showUnder: false,
    perspective: Math.round(width * 1.94),
  });
  stage.style.left = '0';
  stage.style.top = '0';
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  return { stage, setProgress, w: width / 2, h: height };
}