import { coverMarkup, coverElementMarkup } from './cover.js';
import { STICKER_MAP, stickerMarkup } from '../core/materials.js';
import { addImageAsset } from '../core/media.js';
import { saveNotebook } from '../core/store.js';
import { clamp, pickFile, uid } from '../core/utils.js';
import { icon } from '../core/icons.js';
import { toast } from './toast.js';
import '../styles/cover-studio.css';

const COVER_W = 640;
const COVER_H = 905;

function stickerThumb(def, index) {
  if (def.src) return `<img src="${def.src}" alt="" loading="lazy" draggable="false" />`;
  return `<span style="color:#3a3128">${stickerMarkup(def, `csp${index}`)}</span>`;
}

function escapeSelector(value) {
  return String(value).replace(/["\\]/g, '\\$&');
}

export function openCoverStudio({ notebook, onSaved, onClose } = {}) {
  if (!notebook || document.querySelector('.cover-studio')) return;

  const elements = (notebook.cover?.elements || []).map((el) => ({ ...el }));
  const draft = {
    ...notebook,
    cover: { ...notebook.cover, elements },
  };

  const overlay = document.createElement('div');
  overlay.className = 'cover-studio';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'cs-title');

  const palette = Object.values(STICKER_MAP).filter((def) => def && (def.svg || def.src));

  overlay.innerHTML = `
    <div class="cs-scrim" data-cs-cancel></div>
    <div class="cs-shell">
      <section class="cs-stage">
        <div class="cs-cover-frame" data-cs-frame>${coverMarkup(draft, { size: 'studio' })}</div>
        <p class="cs-hint">拖动素材移动位置 · 右侧滑杆控制大小和角度</p>
      </section>
      <aside class="cs-panel">
        <header class="cs-head">
          <div>
            <span class="cs-kicker">COVER STUDIO</span>
            <h2 id="cs-title">封面 DIY</h2>
          </div>
          <button class="icon-btn" type="button" data-cs-cancel aria-label="关闭封面编辑">${icon('x', 18)}</button>
        </header>
        <div class="cs-tools">
          <button class="cs-upload" type="button" data-cs-upload>${icon('image', 14)} 上传图片</button>
        </div>
        <div class="cs-label">贴纸素材</div>
        <div class="cs-palette" data-cs-palette>
          ${palette.map((def, i) => `<button class="cs-sticker" type="button" data-cs-sticker="${def.id}" title="${def.name}" aria-label="添加 ${def.name}">${stickerThumb(def, i)}</button>`).join('')}
        </div>
        <div class="cs-controls" data-cs-controls hidden>
          <div class="cs-control">
            <span>大小</span>
            <input type="range" min="30" max="560" step="1" data-cs-size />
            <em data-cs-size-label>0%</em>
          </div>
          <div class="cs-control">
            <span>角度</span>
            <input type="range" min="-45" max="45" step="1" data-cs-rot />
            <em data-cs-rot-label>0°</em>
          </div>
          <button class="cs-delete" type="button" data-cs-delete>${icon('trash', 13)} 删除素材</button>
        </div>
        <div class="cs-empty-note" data-cs-empty>点选封面上的素材，或从左侧添加贴纸 / 图片。</div>
        <div class="cs-foot">
          <button class="btn btn-ghost btn-sm" type="button" data-cs-cancel>取消</button>
          <button class="btn btn-primary btn-sm" type="button" data-cs-save>${icon('check', 14)} 保存封面</button>
        </div>
      </aside>
    </div>
  `;

  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.body.appendChild(overlay);

  const frame = overlay.querySelector('[data-cs-frame]');
  const preview = frame.querySelector('.cover');
  const custom = preview.querySelector('.cover-custom');
  const controls = overlay.querySelector('[data-cs-controls]');
  const empty = overlay.querySelector('[data-cs-empty]');
  const sizeInput = overlay.querySelector('[data-cs-size]');
  const sizeLabel = overlay.querySelector('[data-cs-size-label]');
  const rotInput = overlay.querySelector('[data-cs-rot]');
  const rotLabel = overlay.querySelector('[data-cs-rot-label]');

  let selectedId = null;
  let selectedRatio = 1;

  const selectedEl = () => elements.find((el) => el.id === selectedId) || null;

  function updateNode(el, node) {
    if (!node) return;
    node.style.left = `${((el.x / COVER_W) * 100).toFixed(3)}%`;
    node.style.top = `${((el.y / COVER_H) * 100).toFixed(3)}%`;
    node.style.width = `${((el.w / COVER_W) * 100).toFixed(3)}%`;
    node.style.height = `${((el.h / COVER_H) * 100).toFixed(3)}%`;
    node.style.transform = `rotate(${Number(el.rot) || 0}deg)`;
  }

  function nodeFor(id) {
    return custom.querySelector(`[data-cover-el="${escapeSelector(id)}"]`);
  }

  function refreshCustom() {
    custom.innerHTML = elements.map(coverElementMarkup).join('');
    if (selectedId) {
      const node = nodeFor(selectedId);
      if (node) node.classList.add('is-selected');
    }
  }

  function syncSelection() {
    const el = selectedEl();
    custom.querySelectorAll('.cover-el.is-selected').forEach((node) => node.classList.remove('is-selected'));
    if (el) {
      nodeFor(el.id)?.classList.add('is-selected');
      controls.hidden = false;
      empty.style.display = 'none';
      selectedRatio = el.w > 0 ? el.h / el.w : 1;
      sizeInput.min = String(Math.min(30, Math.round(el.w)));
      sizeInput.max = String(Math.max(560, Math.round(el.w)));
      sizeInput.value = String(Math.round(el.w));
      sizeLabel.textContent = `${Math.round((el.w / COVER_W) * 100)}%`;
      rotInput.value = String(Math.round(Number(el.rot) || 0));
      rotLabel.textContent = `${Math.round(Number(el.rot) || 0)}°`;
    } else {
      controls.hidden = true;
      empty.style.display = elements.length ? 'none' : 'block';
    }
  }

  function select(id) {
    selectedId = id || null;
    syncSelection();
  }

  function addElement(partial) {
    const el = {
      id: uid('cel'),
      x: 0,
      y: 0,
      w: 120,
      h: 120,
      rot: 0,
      ...partial,
    };
    el.x = clamp(Math.round((COVER_W - el.w) / 2 + (elements.length % 3) * 14), -el.w * 0.5, COVER_W - el.w * 0.5);
    el.y = clamp(Math.round((COVER_H - el.h) / 2 + (elements.length % 4) * 10), -el.h * 0.5, COVER_H - el.h * 0.5);
    elements.push(el);
    refreshCustom();
    select(el.id);
  }

  function addSticker(stickerId) {
    const def = STICKER_MAP[stickerId];
    if (!def) return;
    let w = def.w || 140;
    let h = def.h || 140;
    if (w > COVER_W * 0.62) {
      const scale = (COVER_W * 0.62) / w;
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }
    addElement({
      type: 'sticker',
      stickerId,
      x: 0,
      y: 0,
      w,
      h,
      color: '#2B2723',
      opacity: 1,
    });
  }

  async function uploadImage() {
    const [file] = await pickFile('image/*');
    if (!file) return;
    try {
      const asset = await addImageAsset(file);
      const ratio = asset.h && asset.w ? asset.h / asset.w : 1;
      const w = 320;
      const h = Math.round(w * ratio);
      addElement({ type: 'image', assetId: asset.id, x: 0, y: 0, w, h });
      toast('图片已贴到封面上', { tone: 'success' });
    } catch (err) {
      toast(err?.message || '这张图片没能贴到封面上');
    }
  }

  function updateSelectedSize(value) {
    const el = selectedEl();
    if (!el) return;
    const centerX = el.x + el.w / 2;
    const centerY = el.y + el.h / 2;
    const nextW = clamp(Number(value) || el.w, 30, 620);
    const nextH = Math.max(8, Math.round(nextW * selectedRatio));
    el.w = nextW;
    el.h = nextH;
    el.x = clamp(centerX - nextW / 2, -nextW * 0.65, COVER_W - nextW * 0.35);
    el.y = clamp(centerY - nextH / 2, -nextH * 0.65, COVER_H - nextH * 0.35);
    updateNode(el, nodeFor(el.id));
    sizeLabel.textContent = `${Math.round((nextW / COVER_W) * 100)}%`;
  }

  function updateSelectedRot(value) {
    const el = selectedEl();
    if (!el) return;
    el.rot = Number(value) || 0;
    updateNode(el, nodeFor(el.id));
    rotLabel.textContent = `${Math.round(el.rot)}°`;
  }

  function close() {
    overlay.classList.add('is-leaving');
    window.setTimeout(() => {
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      onClose?.();
    }, 180);
  }

  function save() {
    notebook.cover = { ...notebook.cover, elements: elements.map((el) => ({ ...el })) };
    saveNotebook(notebook, { touch: true });
    close();
    onSaved?.();
    toast('封面已保存', { tone: 'success' });
  }

  overlay.addEventListener('pointerdown', (e) => {
    const node = e.target.closest('[data-cover-el]');
    if (!node) {
      if (e.target.closest('[data-cs-frame]')) select(null);
      return;
    }
    e.preventDefault();
    const el = elements.find((item) => item.id === node.dataset.coverEl);
    if (!el) return;
    select(el.id);
    node.classList.add('is-dragging');
    const body = preview.querySelector('.cover-body') || preview;
    const rect = body.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = el.x;
    const originY = el.y;
    const onMove = (ev) => {
      const dx = ((ev.clientX - startX) / Math.max(1, rect.width)) * COVER_W;
      const dy = ((ev.clientY - startY) / Math.max(1, rect.height)) * COVER_H;
      el.x = clamp(originX + dx, -el.w * 0.7, COVER_W - el.w * 0.3);
      el.y = clamp(originY + dy, -el.h * 0.7, COVER_H - el.h * 0.3);
      updateNode(el, node);
    };
    const onUp = () => {
      node.classList.remove('is-dragging');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  overlay.addEventListener('click', (e) => {
    if (e.target.closest('[data-cs-cancel]')) {
      close();
      return;
    }
    if (e.target.closest('[data-cs-save]')) {
      save();
      return;
    }
    if (e.target.closest('[data-cs-upload]')) {
      uploadImage();
      return;
    }
    const stickerBtn = e.target.closest('[data-cs-sticker]');
    if (stickerBtn) {
      addSticker(stickerBtn.dataset.csSticker);
      return;
    }
    if (e.target.closest('[data-cs-delete]')) {
      if (!selectedId) return;
      const index = elements.findIndex((el) => el.id === selectedId);
      if (index >= 0) elements.splice(index, 1);
      selectedId = null;
      refreshCustom();
      syncSelection();
    }
  });

  sizeInput.addEventListener('input', () => updateSelectedSize(sizeInput.value));
  rotInput.addEventListener('input', () => updateSelectedRot(rotInput.value));

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  overlay.addEventListener('keydown', onKey);

  syncSelection();
  overlay.querySelector('[data-cs-cancel]')?.focus({ preventScroll: true });

  return { close };
}