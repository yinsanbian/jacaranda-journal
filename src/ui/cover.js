import { esc, contrastInk, mixColor, isDark } from '../core/utils.js';
import { FLOWER_MARK } from '../core/icons.js';
import { imageAssetUrl } from '../core/media.js';
import { STICKER_MAP, stickerMarkup } from '../core/materials.js';

const COVER_EL_W = 640;
const COVER_EL_H = 905;
let coverElSeq = 0;

export function coverElementMarkup(el) {
  if (!el || !el.type) return '';
  const left = ((Number(el.x) || 0) / COVER_EL_W) * 100;
  const top = ((Number(el.y) || 0) / COVER_EL_H) * 100;
  const width = ((Number(el.w) || 120) / COVER_EL_W) * 100;
  const height = ((Number(el.h) || 120) / COVER_EL_H) * 100;
  const style = `left:${left.toFixed(3)}%;top:${top.toFixed(3)}%;width:${width.toFixed(3)}%;height:${height.toFixed(3)}%;transform:rotate(${Number(el.rot) || 0}deg);`;
  let inner = '';
  if (el.type === 'sticker') {
    const def = STICKER_MAP[el.stickerId];
    if (!def) return '';
    if (def.src) {
      inner = `<img class="cover-el-img" src="${esc(def.src)}" alt="" loading="lazy" draggable="false" />`;
    } else {
      coverElSeq += 1;
      inner = `<span class="cover-el-svg" style="color:${esc(el.color || '#2B2723')};opacity:${Number(el.opacity ?? 1)}">${stickerMarkup(def, `cel${coverElSeq}`)}</span>`;
    }
  } else if (el.type === 'image') {
    const url = imageAssetUrl(el.assetId);
    inner = url
      ? `<img class="cover-el-img is-photo" src="${esc(url)}" alt="" loading="lazy" draggable="false" />`
      : '<span class="cover-el-missing">素材</span>';
  }
  return `<span class="cover-el cover-el--${esc(el.type)}" data-cover-el="${esc(el.id || '')}" style="${style}">${inner}</span>`;
}

const KICKERS = {
  journal: 'BOTANICAL JOURNAL',
  notes: 'MORNING NOTES',
  diary: 'EVENING DIARY',
};

function bloomShape(cx, cy, r, rot = 0) {
  let petals = '';
  for (let i = 0; i < 5; i += 1) {
    petals += `<ellipse cx="${cx}" cy="${(cy - r * 0.5).toFixed(1)}" rx="${(r * 0.31).toFixed(1)}" ry="${(r * 0.5).toFixed(1)}" transform="rotate(${rot + i * 72} ${cx} ${cy})"/>`;
  }
  return `<g>${petals}<circle cx="${cx}" cy="${cy}" r="${(r * 0.09).toFixed(1)}"/></g>`;
}

function leafShape(x, y, len, rot) {
  const w = len * 0.42;
  return `<path d="M0 0C${len * 0.28} ${-w} ${len * 0.78} ${-w} ${len} 0C${len * 0.78} ${w} ${len * 0.28} ${w} 0 0Z" transform="translate(${x} ${y}) rotate(${rot})"/>`;
}

function patternSvg(pattern, ink) {
  if (pattern === 'bloom') {
    return `<svg class="cover-pattern" viewBox="0 0 300 420" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g stroke="${ink}" stroke-width="1.15" fill="none" opacity=".52">
        <g fill="${ink}" fill-opacity=".035">
          ${bloomShape(233, 326, 73, 8)}
          ${bloomShape(74, 104, 30, 26)}
          ${bloomShape(126, 72, 15, -12)}
        </g>
        <path d="M58 132c38 36 62 78 84 130 22 52 38 92 56 128" stroke-linecap="round"/>
        <path d="M82 170c-18-8-32-20-42-36M108 216c-16 2-32-4-46-16M142 292c-18 4-34 0-48-10M176 356c-14 8-28 10-42 6" stroke-linecap="round"/>
        ${leafShape(74, 164, 30, 148)}
        ${leafShape(112, 232, 26, 205)}
        ${leafShape(150, 306, 28, 165)}
        ${leafShape(190, 380, 24, 210)}
        <circle cx="242" cy="90" r="2.2" fill="${ink}" stroke="none"/>
        <circle cx="206" cy="132" r="1.6" fill="${ink}" stroke="none"/>
        <path d="M22 396c30-12 56-14 82-8" opacity=".5"/>
      </g>
    </svg>`;
  }

  if (pattern === 'sprig') {
    return `<svg class="cover-pattern" viewBox="0 0 300 420" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g stroke="${ink}" stroke-width="1.15" fill="none" opacity=".5">
        <path d="M-8 424C34 368 56 300 76 238 98 168 132 106 196 58" stroke-linecap="round"/>
        ${leafShape(34, 356, 38, 24)}
        ${leafShape(48, 312, 32, 172)}
        ${leafShape(68, 268, 40, 14)}
        ${leafShape(86, 220, 33, 176)}
        ${leafShape(108, 172, 41, 22)}
        ${leafShape(132, 126, 33, 184)}
        ${leafShape(160, 90, 36, 26)}
        <g fill="${ink}" fill-opacity=".04">
          ${bloomShape(214, 74, 22, 30)}
          ${bloomShape(244, 42, 13, -10)}
        </g>
        <path d="M18 390c26 0 44 6 62 18" stroke-linecap="round" opacity=".6"/>
      </g>
    </svg>`;
  }

  if (pattern === 'arcs') {
    return `<svg class="cover-pattern" viewBox="0 0 300 420" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g stroke="${ink}" fill="none" opacity=".46">
        <path d="M20 340C58 282 112 244 176 222 230 204 270 202 320 208" stroke-width="1"/>
        <path d="M20 372C66 306 122 264 188 240 242 220 284 218 322 222" stroke-width="1"/>
        <path d="M36 404C82 338 140 294 198 272 250 252 288 250 322 254" stroke-width="1"/>
        <path d="M246 74c9-18 28-27 48-24 18 3 30 16 34 32" stroke-width="1" stroke-dasharray="1.5 5"/>
        <circle cx="266" cy="98" r="2.4" fill="${ink}" stroke="none"/>
        <circle cx="242" cy="112" r="1.4" fill="${ink}" stroke="none"/>
        <path d="M58 84c3 18 16 27 32 30" stroke-width=".9" opacity=".7"/>
        <path d="M58 84c-1 12-5 20-12 26" stroke-width=".9" opacity=".5"/>
      </g>
    </svg>`;
  }

  return '';
}

export function coverMarkup(notebook, options = {}) {
  const {
    size = 'card',
    className = '',
    showBinding = true,
  } = options;
  const cover = notebook.cover || {};
  const color = cover.color || '#8C90CB';
  const photoUrl = cover.assetId ? imageAssetUrl(cover.assetId) : (cover.art || '');
  const ink = photoUrl ? '#F7F1E4' : contrastInk(color);
  const dark = photoUrl || isDark(color);
  const deep = mixColor(color, '#1B1712', 0.34);
  const kicker = KICKERS[notebook.categoryId] || 'PRIVATE NOTEBOOK';
  const pages = notebook.pages?.length || 0;
  const year = new Date(notebook.createdAt || Date.now()).getFullYear();
  const title = String(notebook.title || '未命名手帐');
  const binding = notebook.binding || 'rings';
  const showTitle = cover.showTitle !== false;

  const rings = Array.from({ length: 6 }, (_, i) => `<span class="cover-ring" style="--i:${i}"></span>`).join('');

  return `
    <div class="cover cover--${esc(size)} ${dark ? 'is-dark' : 'is-light'} ${photoUrl ? 'has-photo' : ''} ${showTitle ? '' : 'hide-plate'} ${className}"
         style="--cover:${color};--cover-ink:${ink};--cover-deep:${deep};">
      <div class="cover-pages" aria-hidden="true"></div>
      <div class="cover-body cover-tex-${esc(cover.texture || 'linen')}">
        ${photoUrl ? `<img class="cover-photo" src="${esc(photoUrl)}" alt="" loading="lazy" onerror="this.remove()" />` : ''}
        <div class="cover-tex" aria-hidden="true"></div>
        <div class="cover-sheen" aria-hidden="true"></div>
        ${patternSvg(cover.pattern || 'none', ink)}
        <div class="cover-frame" aria-hidden="true"></div>
        <div class="cover-emblem" aria-hidden="true">${FLOWER_MARK}</div>
        <div class="cover-plate">
          <span class="cover-overline">${esc(kicker)}</span>
          <h3 class="cover-name">${esc(title)}</h3>
          <span class="cover-rule" aria-hidden="true"></span>
          <span class="cover-meta">A5 · ${String(pages).padStart(2, '0')} PAGES · ${year}</span>
        </div>
        <span class="cover-foot">JACARANDA STUDIO</span>
        <span class="cover-custom" aria-hidden="true">${(notebook.cover?.elements || []).map(coverElementMarkup).join('')}</span>
        ${showBinding && binding === 'stitch' ? '<span class="cover-stitch" aria-hidden="true"></span>' : ''}
      </div>
      ${showBinding && binding === 'rings' ? `<div class="cover-rings" aria-hidden="true">${rings}</div>` : ''}
    </div>
  `;
}

export function coverKicker(categoryId) {
  return KICKERS[categoryId] || 'PRIVATE NOTEBOOK';
}