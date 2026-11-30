import { paperLineColor } from '../core/model.js';
import { isDark, contrastInk } from '../core/utils.js';

export function paperVars(paper) {
  const dark = isDark(paper.color);
  return {
    '--paper': paper.color,
    '--rule': paperLineColor(paper.color),
    '--margin-rule': dark ? 'rgba(226, 178, 166, 0.34)' : 'rgba(191, 123, 108, 0.5)',
    '--page-ink': contrastInk(paper.color),
  };
}

export function applyPaperStyle(el, paper) {
  const vars = paperVars(paper);
  Object.entries(vars).forEach(([key, value]) => el.style.setProperty(key, value));
  el.dataset.paperType = paper.type || 'grid';
  el.dataset.margin = paper.margin ? 'true' : 'false';
  return el;
}

export function paperStyleAttr(paper) {
  const vars = paperVars(paper);
  return Object.entries(vars).map(([key, value]) => `${key}:${value}`).join(';');
}