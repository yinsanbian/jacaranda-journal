import { uid, clamp, contrastInk, mixColor } from './utils.js';
import { STICKER_MAP, DEFAULT_CATEGORIES } from './materials.js';

export const PAGE_W = 640;
export const PAGE_H = 905;
export const SPREAD_W = PAGE_W * 2;

export const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export function createPage(paper, elements = []) {
  return {
    id: uid('page'),
    paper: {
      type: paper?.type || 'grid',
      color: paper?.color || '#FBF8F1',
      margin: Boolean(paper?.margin),
    },
    elements,
  };
}

export function makeText(partial = {}) {
  return {
    id: uid('el'),
    type: 'text',
    x: 72,
    y: 96,
    w: 360,
    rot: 0,
    text: '写点什么…',
    font: 'serif',
    size: 22,
    weight: 400,
    italic: false,
    color: '#2B2723',
    align: 'left',
    lineHeight: 1.65,
    letterSpacing: 0,
    ...partial,
  };
}

export function makeSticker(stickerId, partial = {}) {
  const def = STICKER_MAP[stickerId] || STICKER_MAP['wc-floret'];
  return {
    id: uid('el'),
    type: 'sticker',
    stickerId: def.id,
    x: Math.round((PAGE_W - def.w) / 2),
    y: Math.round(PAGE_H * 0.4),
    w: def.w,
    h: def.h,
    rot: 0,
    color: '#2B2723',
    opacity: 1,
    ...partial,
  };
}

export function makeInk(partial = {}) {
  return {
    id: uid('el'),
    type: 'ink',
    x: 0,
    y: 0,
    w: 8,
    h: 8,
    rot: 0,
    color: '#2B2723',
    width: 3,
    widths: [],
    points: [],
    ...partial,
  };
}

export function makeImage(asset, partial = {}) {
  const ratio = asset?.w && asset?.h ? asset.h / asset.w : 1;
  const w = partial.w || 280;
  return {
    id: uid('el'),
    type: 'image',
    assetId: asset?.id || '',
    x: Math.round((PAGE_W - w) / 2),
    y: 200,
    w,
    h: Math.round(w * ratio),
    rot: 0,
    frame: 'paper',
    radius: 2,
    ...partial,
  };
}

function startOfDayDate() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return {
    cn: `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${WEEKDAYS[d.getDay()]}`,
    dotted: `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`,
    year: d.getFullYear(),
  };
}

export function templateElements(template, { title, paper }) {
  const dark = contrastInk(paper?.color || '#FBF8F1') === '#F5EFE3';
  const ink = dark ? '#F5EFE3' : '#2B2723';
  const muted = dark ? 'rgba(245,239,227,.62)' : '#7A7063';
  const accent = dark ? '#C8CBF0' : '#6F73AE';
  const date = startOfDayDate();

  if (template === 'title') {
    return [
      makeSticker('wc-floret', {
        x: 262,
        y: 148,
        w: 116,
        h: 116,
        rot: -3,
        color: ink,
      }),
      makeText({
        x: 80,
        y: 274,
        w: 480,
        text: title || '花间手帐',
        size: 44,
        font: 'serif',
        color: ink,
        align: 'center',
        letterSpacing: 2,
        lineHeight: 1.3,
      }),
      makeText({
        x: 100,
        y: 356,
        w: 440,
        text: `JACARANDA JOURNAL · ${date.year}`,
        size: 11,
        font: 'sans',
        color: muted,
        align: 'center',
        letterSpacing: 3.2,
        lineHeight: 1.4,
      }),
      makeText({
        x: 100,
        y: 396,
        w: 440,
        text: `始于 ${date.dotted}`,
        size: 14,
        font: 'serif',
        color: accent,
        align: 'center',
        lineHeight: 1.5,
      }),
      makeSticker('wc-washi-grid', {
        x: 218,
        y: 488,
        w: 204,
        h: 51,
        rot: -1.6,
        color: ink,
      }),
      makeSticker('wc-sprig', {
        x: 402,
        y: 630,
        w: 200,
        h: 200,
        rot: -2.5,
        color: ink,
        opacity: 0.92,
      }),
    ];
  }

  if (template === 'date') {
    return [
      makeSticker('wc-washi-petal', {
        x: 408,
        y: 50,
        w: 176,
        h: 44,
        rot: 4.5,
        color: ink,
      }),
      makeText({
        x: 64,
        y: 64,
        w: 300,
        text: date.cn,
        size: 12.5,
        font: 'sans',
        color: muted,
        letterSpacing: 0.8,
        lineHeight: 1.6,
      }),
      makeText({
        x: 64,
        y: 104,
        w: 470,
        text: title || '今日手记',
        size: 36,
        font: 'serif',
        color: ink,
        letterSpacing: 1,
        lineHeight: 1.35,
      }),
      makeText({
        x: 64,
        y: 166,
        w: 300,
        text: "TODAY'S PAGES",
        size: 10,
        font: 'display',
        color: accent,
        letterSpacing: 3.6,
        lineHeight: 1.5,
      }),
      makeSticker('wc-eucalyptus', {
        x: 438,
        y: 640,
        w: 162,
        h: 162,
        rot: 5,
        color: ink,
        opacity: 0.88,
      }),
    ];
  }

  return [];
}

export function createNotebook(draft = {}) {
  const categories = draft.categories?.length ? draft.categories : DEFAULT_CATEGORIES;
  const categoryId = categories.some((c) => c.id === draft.categoryId) ? draft.categoryId : categories[0].id;
  const title = String(draft.title || '').trim() || '未命名手帐';
  const paper = {
    type: draft.paper?.type || 'grid',
    color: draft.paper?.color || '#FBF8F1',
    margin: Boolean(draft.paper?.margin),
  };
  const pageCount = clamp(Number(draft.pageCount) || 16, 2, 120);
  const pages = Array.from({ length: pageCount }, (_, index) => createPage(
    paper,
    index === 0 ? templateElements(draft.template || 'blank', { title, paper }) : [],
  ));
  const now = Date.now();
  return {
    id: uid('nb'),
    title,
    categoryId,
    cover: {
      color: draft.cover?.color || '#8C90CB',
      texture: draft.cover?.texture || 'linen',
      pattern: draft.cover?.pattern || 'bloom',
      assetId: draft.cover?.assetId || null,
      art: draft.cover?.art || null,
      showTitle: draft.cover?.showTitle ?? !draft.cover?.art,
    },
    binding: ['rings', 'stitch', 'none'].includes(draft.binding) ? draft.binding : 'rings',
    paper,
    pages,
    createdAt: now,
    updatedAt: now,
    view: { spread: 0, activePage: 0 },
  };
}

export function normalizeNotebook(nb) {
  if (!nb || typeof nb !== 'object') return null;
  const book = { ...nb };
  book.id = book.id || uid('nb');
  book.title = String(book.title || '未命名手帐');
  book.categoryId = book.categoryId || 'journal';
  book.cover = {
    color: '#8C90CB',
    texture: 'linen',
    pattern: 'bloom',
    assetId: null,
    art: null,
    showTitle: true,
    ...(book.cover || {}),
  };
  book.cover.elements = Array.isArray(book.cover.elements)
    ? book.cover.elements.map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const type = raw.type === 'image' ? 'image' : 'sticker';
      const el = {
        ...raw,
        id: raw.id || uid('cel'),
        type,
        x: Number(raw.x) || 0,
        y: Number(raw.y) || 0,
        w: Math.max(8, Number(raw.w) || 120),
        h: Math.max(8, Number(raw.h) || 120),
        rot: Number(raw.rot) || 0,
      };
      if (type === 'sticker') {
        el.stickerId = String(raw.stickerId || 'wc-floret');
        el.color = raw.color || '#2B2723';
        el.opacity = Number.isFinite(Number(raw.opacity)) ? Number(raw.opacity) : 1;
      } else {
        el.assetId = String(raw.assetId || '');
      }
      return el;
    }).filter(Boolean)
    : [];
  book.binding = ['rings', 'stitch', 'none'].includes(book.binding) ? book.binding : 'rings';
  book.spineStyle = ['classic', 'minimal', 'ribbon', 'botanical', 'stitch'].includes(book.spineStyle)
    ? book.spineStyle
    : (book.binding === 'stitch' ? 'stitch' : book.binding === 'none' ? 'minimal' : 'classic');
  book.paper = {
    type: 'grid',
    color: '#FBF8F1',
    margin: false,
    ...(book.paper || {}),
  };
  book.pages = Array.isArray(book.pages) && book.pages.length
    ? book.pages.map((page) => ({
      id: page.id || uid('page'),
      paper: {
        type: 'grid',
        color: '#FBF8F1',
        margin: false,
        ...(page.paper || book.paper),
      },
      elements: Array.isArray(page.elements) ? page.elements.map((raw) => {
        const el = { ...raw, id: raw.id || uid('el') };
        if (el.type === 'ink') {
          el.points = Array.isArray(el.points) ? el.points.filter((n) => Number.isFinite(Number(n))).map(Number) : [];
          el.color = el.color || '#2B2723';
          el.width = Number(el.width) || 3;
          if (Array.isArray(el.widths)) {
            el.widths = el.widths.filter((n) => Number.isFinite(Number(n))).map(Number);
          } else {
            el.widths = [];
          }
          el.w = Math.max(2, Number(el.w) || 2);
          el.h = Math.max(2, Number(el.h) || 2);
          el.x = Number(el.x) || 0;
          el.y = Number(el.y) || 0;
        }
        return el;
      }) : [],
    }))
    : [createPage(book.paper), createPage(book.paper)];
  book.createdAt = book.createdAt || Date.now();
  book.updatedAt = book.updatedAt || book.createdAt;
  book.view = {
    spread: Math.max(0, Number(book.view?.spread) || 0),
    activePage: Math.max(0, Number(book.view?.activePage) || 0),
  };
  return book;
}

export function paperLineColor(paperColor) {
  const dark = contrastInk(paperColor) === '#F5EFE3';
  return dark ? mixColor(paperColor, '#D9D6EA', 0.22) : mixColor(paperColor, '#6D6A7C', 0.22);
}

export function createCategory(name, index = 0) {
  const palette = ['#8C90CB', '#8D9B87', '#C99C8B', '#B08D57', '#7E93A6', '#B18FB5'];
  return {
    id: `cat_${uid('c').slice(-8)}`,
    name,
    color: palette[index % palette.length],
  };
}

export function pageHasContent(page) {
  return Array.isArray(page?.elements) && page.elements.length > 0;
}