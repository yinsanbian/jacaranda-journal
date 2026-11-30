import { getState } from '../core/store.js';
import {
  COVER_COLORS,
  COVER_TEXTURES,
  COVER_PATTERNS,
  COVER_ART,
  BINDINGS,
  PAPER_TYPES,
  PAPER_COLORS,
  PAGE_TEMPLATES,
} from '../core/materials.js';
import { FLOWER_MARK, icon } from '../core/icons.js';
import { esc, clamp, pickFile, wait, contrastInk } from '../core/utils.js';
import { paperStyleAttr, paperVars } from '../ui/paper.js';
import { coverMarkup } from '../ui/cover.js';
import { addImageAsset } from '../core/media.js';
import { burstPetals } from '../ui/petals.js';
import { toast } from '../ui/toast.js';

const DEFAULT_COVER = { color: '#8C90CB', texture: 'linen', pattern: 'bloom', assetId: null, art: null, showTitle: true };
const DEFAULT_PAPER = { type: 'grid', color: '#FBF8F1', margin: false };

function clampPages(value) {
  return clamp(Math.round(Number(value) || 16), 4, 120);
}

function buildDraft(preset, defaultCategory) {
  const state = getState();
  const cats = state.categories;
  const presetCat = preset?.categoryId;
  const categoryId = cats.some((c) => c.id === presetCat)
    ? presetCat
    : (cats.some((c) => c.id === defaultCategory) ? defaultCategory : cats[0]?.id || 'journal');
  return {
    title: preset?.title || '',
    categoryId,
    cover: { ...DEFAULT_COVER, ...(preset?.cover || {}) },
    binding: preset?.binding || 'rings',
    paper: { ...DEFAULT_PAPER, ...(preset?.paper || {}) },
    pageCount: clampPages(preset?.pageCount || 16),
    template: preset?.template || 'title',
  };
}

function draftNotebook(draft) {
  return {
    title: draft.title.trim() || '未命名手帐',
    categoryId: draft.categoryId,
    cover: { ...draft.cover },
    binding: draft.binding,
    pages: new Array(draft.pageCount),
    createdAt: Date.now(),
  };
}

function paperAttrs(paper) {
  return `data-paper-type="${esc(paper.type)}" data-margin="${paper.margin ? 'true' : 'false'}" style="${paperStyleAttr(paper)}"`;
}

export function openCreator({ preset = null, defaultCategory = 'journal', onFinish } = {}) {
  if (document.querySelector('.creator-overlay')) return;

  const opener = document.activeElement;
  const draft = buildDraft(preset, defaultCategory);
  const app = document.getElementById('app');
  const overlayRoot = document.getElementById('overlay-root');
  let busy = false;
  let closed = false;

  const categories = getState().categories;

  const overlay = document.createElement('div');
  overlay.className = 'creator-overlay';
  overlay.innerHTML = `
    <div class="creator-scrim" data-creator-close></div>
    <div class="creator-panel" role="dialog" aria-modal="true" aria-labelledby="creator-heading">
      <header class="creator-head">
        <div class="creator-head-brand">
          <span class="creator-mark">${FLOWER_MARK}</span>
          <span>
            <strong>装订台</strong>
            <em>BINDING ATELIER</em>
          </span>
        </div>
        <div class="creator-steps" aria-hidden="true">
          <span class="is-current">01 · 挑选</span><i></i><span>02 · 装订</span>
        </div>
        <button class="icon-btn creator-close" type="button" data-creator-close aria-label="关闭创建器">${icon('x', 18)}</button>
      </header>

      <div class="creator-body">
        <aside class="creator-preview">
          <div class="preview-topline">
            <span class="preview-label">LIVE PREVIEW · 预览</span>
            <span class="preview-size">A5 · 148 × 210 MM</span>
          </div>
          <div class="preview-stage" data-preview-stage>
            <span class="preview-halo" aria-hidden="true"></span>
            <span class="preview-stamp" aria-hidden="true">A5</span>
            <div class="preview-fan" data-preview-fan aria-hidden="true"></div>
            <div class="preview-book" data-preview-book></div>
            <span class="preview-vertical" aria-hidden="true">JACARANDA ATELIER</span>
          </div>
          <div class="preview-caption">
            <strong data-preview-title>未命名手帐</strong>
            <span data-preview-meta>线圈 · 16 页 · 方格纸</span>
          </div>
          <p class="preview-quote">“挑一张喜欢的纸，写一段不必完美的日子。”</p>
        </aside>

        <section class="creator-form">
          <div class="creator-form-scroll">
            <header class="creator-form-head">
              <span class="kicker">NEW NOTEBOOK</span>
              <h2 id="creator-heading">装订一本新的手帐</h2>
              <p>从封面到纸张，都可以慢慢挑。之后也能继续添加页数、更换纸张。</p>
            </header>

            <div class="c-section c-section--title">
              <div class="c-label-row">
                <label class="c-label" for="creator-title">给它起个名字</label>
                <span class="c-count"><span data-title-count>0</span> / 30</span>
              </div>
              <input class="creator-title-input" id="creator-title" maxlength="30" placeholder="未命名手帐" autocomplete="off" data-title-input value="${esc(draft.title)}" />
            </div>

            <div class="c-section">
              <div class="c-label-row">
                <span class="c-label">本子分类</span>
                <span class="c-hint">决定书架上的归类</span>
              </div>
              <div class="c-pill-row" data-categories>
                ${categories.map((cat) => `<button class="c-pill ${cat.id === draft.categoryId ? 'is-active' : ''}" type="button" data-category="${esc(cat.id)}">
                  <span class="c-dot" style="--dot:${esc(cat.color)}"></span>${esc(cat.name)}
                </button>`).join('')}
              </div>
            </div>

            <div class="c-section">
              <div class="c-label-row">
                <span class="c-label">封面</span>
                <span class="c-hint">选图或自己组合</span>
              </div>
              <div class="c-sublabel">艺术封面</div>
              <div class="c-art-row" data-cover-arts>
                ${COVER_ART.map((art) => `<button class="c-art ${draft.cover.art === art.src ? 'is-active' : ''}" type="button" data-cover-art="${esc(art.src)}" title="${esc(art.name)}">
                  <span class="c-art-img"><img src="${esc(art.src)}" alt="" loading="lazy" /></span>
                  <span class="c-art-name">${esc(art.name)}</span>
                </button>`).join('')}
                <button class="c-art c-art--none ${!draft.cover.art ? 'is-active' : ''}" type="button" data-cover-art="" title="不使用艺术封面">
                  <span class="c-art-img c-art-img--none">${icon('palette', 18)}</span>
                  <span class="c-art-name">纯色封面</span>
                </button>
              </div>
              <div class="c-sublabel">或自己组合</div>
              <div class="c-sublabel">主色</div>
              <div class="c-swatch-row" data-cover-colors>
                ${COVER_COLORS.map((c) => `<button class="color-dot color-dot--lg ${c.value.toLowerCase() === draft.cover.color.toLowerCase() ? 'is-active' : ''}" type="button" style="--dot:${c.value}" data-cover-color="${c.value}" title="${esc(c.name)}" aria-label="封面颜色 ${esc(c.name)}"></button>`).join('')}
                <label class="color-dot color-dot--lg color-dot--custom" data-cover-custom-wrap title="自定义颜色" aria-label="自定义封面颜色">
                  <input type="color" value="${draft.cover.color}" data-cover-custom />
                </label>
              </div>
              <div class="c-sublabel">材质</div>
              <div class="c-pill-row" data-textures>
                ${COVER_TEXTURES.map((t) => `<button class="c-pill ${draft.cover.texture === t.id ? 'is-active' : ''}" type="button" data-texture="${t.id}">${t.name}</button>`).join('')}
              </div>
              <div class="c-sublabel">纹样</div>
              <div class="c-pill-row" data-patterns>
                ${COVER_PATTERNS.map((p) => `<button class="c-pill ${draft.cover.pattern === p.id ? 'is-active' : ''}" type="button" data-pattern="${p.id}">${p.name}</button>`).join('')}
              </div>
              <div class="c-upload-row" data-cover-upload-slot></div>
            </div>

            <div class="c-section">
              <div class="c-label-row">
                <span class="c-label">装订方式</span>
                <span class="c-hint">决定书脊的样子</span>
              </div>
              <div class="c-binding-row" data-bindings>
                ${BINDINGS.map((b) => `<button class="c-binding ${draft.binding === b.id ? 'is-active' : ''}" type="button" data-binding="${b.id}">
                  <span class="c-binding-demo c-binding-demo--${b.id}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                  <span class="c-binding-name">${b.name}</span>
                  <span class="c-binding-desc">${b.desc}</span>
                  <span class="c-check">${icon('check', 11)}</span>
                </button>`).join('')}
              </div>
            </div>

            <div class="c-section">
              <div class="c-label-row">
                <span class="c-label">纸张</span>
                <span class="c-hint">之后可为单页更换</span>
              </div>
              <div class="c-paper-grid" data-paper-types>
                ${PAPER_TYPES.map((p) => `<button class="c-paper ${draft.paper.type === p.id ? 'is-active' : ''}" type="button" data-paper-type-id="${p.id}">
                  <span class="paper-mini paper-surface" ${paperAttrs({ ...draft.paper, type: p.id })}></span>
                  <span class="c-paper-name">${p.name}</span>
                  <span class="c-check">${icon('check', 10)}</span>
                </button>`).join('')}
              </div>
              <div class="c-swatch-row c-swatch-row--paper" data-paper-colors>
                ${PAPER_COLORS.map((c) => `<button class="color-dot ${c.value.toLowerCase() === draft.paper.color.toLowerCase() ? 'is-active' : ''}" type="button" style="--dot:${c.value}" data-paper-color="${c.value}" title="${esc(c.name)}" aria-label="纸张颜色 ${esc(c.name)}"></button>`).join('')}
                <label class="color-dot color-dot--custom" title="自定义纸张颜色" aria-label="自定义纸张颜色">
                  <input type="color" value="${draft.paper.color}" data-paper-custom />
                </label>
              </div>
              <div class="c-margin-row">
                <span>显示左侧边线</span>
                <button class="switch" type="button" role="switch" aria-checked="${draft.paper.margin}" data-margin-toggle></button>
              </div>
            </div>

            <div class="c-section c-section--split">
              <div class="c-col">
                <div class="c-label-row">
                  <span class="c-label">页数</span>
                  <span class="c-hint">4 – 120 页</span>
                </div>
                <div class="c-stepper">
                  <button type="button" class="c-step" data-pages="-1" aria-label="减少页数">${icon('minus', 14)}</button>
                  <div class="c-step-value">
                    <input type="number" min="4" max="120" value="${draft.pageCount}" data-page-input aria-label="页数" />
                    <span>页</span>
                  </div>
                  <button type="button" class="c-step" data-pages="1" aria-label="增加页数">${icon('plus', 14)}</button>
                </div>
              </div>
              <div class="c-col">
                <div class="c-label-row">
                  <span class="c-label">首页模板</span>
                  <span class="c-hint">只作用于第一页</span>
                </div>
                <div class="c-pill-row">
                  ${PAGE_TEMPLATES.map((t) => `<button class="c-pill ${draft.template === t.id ? 'is-active' : ''}" type="button" data-template="${t.id}">${t.name}</button>`).join('')}
                </div>
              </div>
            </div>
          </div>

          <footer class="creator-footer">
            <span class="creator-foot-note">${icon('sparkle', 14)} 创建后可随时继续加页与更换纸张</span>
            <div class="creator-foot-actions">
              <button class="btn btn-ghost" type="button" data-creator-close>取消</button>
              <button class="btn btn-primary btn-lg" type="button" data-create>
                ${icon('book', 17)} 开始装订
              </button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  `;

  overlayRoot.appendChild(overlay);
  app.setAttribute('inert', '');
  document.body.classList.add('creator-open');

  const previewStage = overlay.querySelector('[data-preview-stage]');
  const previewBook = overlay.querySelector('[data-preview-book]');
  const previewFan = overlay.querySelector('[data-preview-fan]');
  const previewTitle = overlay.querySelector('[data-preview-title]');
  const previewMeta = overlay.querySelector('[data-preview-meta]');
  const titleInput = overlay.querySelector('[data-title-input]');
  const titleCount = overlay.querySelector('[data-title-count]');
  const uploadSlot = overlay.querySelector('[data-cover-upload-slot]');
  const pageInput = overlay.querySelector('[data-page-input]');

  function syncUploadSlot() {
    const hasCustom = Boolean(draft.cover.assetId || draft.cover.art);
    uploadSlot.innerHTML = `
      <button class="btn btn-soft btn-sm" type="button" data-upload-cover>${icon('image', 15)} 上传封面图</button>
      ${draft.cover.art
        ? '<span class="c-upload-badge">艺术封面</span>'
        : draft.cover.assetId
          ? '<span class="c-upload-badge">已使用自定义封面</span>'
          : '<span class="c-hint">或上传一张竖版图片</span>'}
      ${hasCustom
        ? `<span class="c-cover-title-toggle">
             <button class="switch" type="button" role="switch" aria-checked="${draft.cover.showTitle !== false}" data-cover-title-toggle aria-label="在封面上叠印书名"></button>
             叠印书名
           </span>
           <button class="link-quiet" type="button" data-remove-cover>移除</button>`
        : ''}
    `;
  }

  function syncPaperMini() {
    const vars = paperVars(draft.paper);
    overlay.querySelectorAll('.paper-mini').forEach((el) => {
      Object.entries(vars).forEach(([key, value]) => el.style.setProperty(key, value));
    });
    const paperCustom = overlay.querySelector('[data-paper-custom]');
    if (paperCustom) paperCustom.value = draft.paper.color;
    overlay.querySelectorAll('[data-paper-color]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.paperColor.toLowerCase() === draft.paper.color.toLowerCase());
    });
  }

  function syncStates() {
    overlay.querySelectorAll('[data-category]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.category === draft.categoryId);
    });
    overlay.querySelectorAll('[data-cover-color]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.coverColor.toLowerCase() === draft.cover.color.toLowerCase());
    });
    const customCover = overlay.querySelector('[data-cover-custom-wrap]');
    if (customCover) {
      const isCustom = !COVER_COLORS.some((c) => c.value.toLowerCase() === draft.cover.color.toLowerCase());
      customCover.classList.toggle('is-active', isCustom);
    }
    const coverCustomInput = overlay.querySelector('[data-cover-custom]');
    if (coverCustomInput) coverCustomInput.value = draft.cover.color;
    overlay.querySelectorAll('[data-texture]').forEach((el) => el.classList.toggle('is-active', el.dataset.texture === draft.cover.texture));
    overlay.querySelectorAll('[data-pattern]').forEach((el) => el.classList.toggle('is-active', el.dataset.pattern === draft.cover.pattern));
    overlay.querySelectorAll('[data-cover-art]').forEach((el) => {
      el.classList.toggle('is-active', (el.dataset.coverArt || '') === (draft.cover.art || ''));
    });
    overlay.querySelectorAll('[data-binding]').forEach((el) => el.classList.toggle('is-active', el.dataset.binding === draft.binding));
    overlay.querySelectorAll('[data-paper-type-id]').forEach((el) => el.classList.toggle('is-active', el.dataset.paperTypeId === draft.paper.type));
    overlay.querySelectorAll('[data-template]').forEach((el) => el.classList.toggle('is-active', el.dataset.template === draft.template));
    const margin = overlay.querySelector('[data-margin-toggle]');
    if (margin) margin.setAttribute('aria-checked', String(draft.paper.margin));
    if (pageInput) pageInput.value = String(draft.pageCount);
    titleCount.textContent = String(draft.title.length);
    syncPaperMini();
  }

  function renderPreview({ pulse = false } = {}) {
    const fake = draftNotebook(draft);
    previewBook.innerHTML = coverMarkup(fake, { size: 'preview' });
    previewFan.innerHTML = `
      <span class="preview-sheet preview-sheet--3 paper-surface" ${paperAttrs(draft.paper)}></span>
      <span class="preview-sheet preview-sheet--2 paper-surface" ${paperAttrs(draft.paper)}></span>
      <span class="preview-sheet preview-sheet--1 paper-surface" ${paperAttrs(draft.paper)}></span>
    `;
    previewTitle.textContent = fake.title;
    const binding = BINDINGS.find((b) => b.id === draft.binding)?.name || '线圈';
    const paper = PAPER_TYPES.find((p) => p.id === draft.paper.type)?.name || '方格纸';
    previewMeta.textContent = `${binding} · ${draft.pageCount} 页 · ${paper}`;
    if (pulse && !document.documentElement.classList.contains('reduce-motion')) {
      previewStage.classList.remove('is-pulse');
      void previewStage.offsetWidth;
      previewStage.classList.add('is-pulse');
    }
  }

  function updateTitle() {
    draft.title = titleInput.value.slice(0, 30);
    titleCount.textContent = String(draft.title.length);
    previewTitle.textContent = draft.title.trim() || '未命名手帐';
    previewBook.innerHTML = coverMarkup(draftNotebook(draft), { size: 'preview' });
  }

  function refreshAll({ pulse = true } = {}) {
    syncStates();
    syncUploadSlot();
    renderPreview({ pulse });
  }

  /* Interaction */
  overlay.addEventListener('click', async (e) => {
    if (busy) return;
    if (e.target.closest('[data-creator-close]')) {
      close();
      return;
    }

    const coverArt = e.target.closest('[data-cover-art]');
    if (coverArt) {
      draft.cover.art = coverArt.dataset.coverArt || null;
      draft.cover.assetId = null;
      draft.cover.showTitle = !draft.cover.art;
      if (draft.cover.art) draft.cover.pattern = 'none';
      refreshAll();
      return;
    }

    const coverColor = e.target.closest('[data-cover-color]');
    if (coverColor) {
      draft.cover.art = null;
      draft.cover.showTitle = true;
      draft.cover.color = coverColor.dataset.coverColor;
      refreshAll();
      return;
    }

    const texture = e.target.closest('[data-texture]');
    if (texture) {
      draft.cover.art = null;
      draft.cover.showTitle = true;
      draft.cover.texture = texture.dataset.texture;
      refreshAll();
      return;
    }

    const pattern = e.target.closest('[data-pattern]');
    if (pattern) {
      draft.cover.art = null;
      draft.cover.showTitle = true;
      draft.cover.pattern = pattern.dataset.pattern;
      refreshAll();
      return;
    }

    const category = e.target.closest('[data-category]');
    if (category) {
      draft.categoryId = category.dataset.category;
      refreshAll();
      return;
    }

    const binding = e.target.closest('[data-binding]');
    if (binding) {
      draft.binding = binding.dataset.binding;
      refreshAll();
      return;
    }

    const paperType = e.target.closest('[data-paper-type-id]');
    if (paperType) {
      draft.paper.type = paperType.dataset.paperTypeId;
      refreshAll();
      return;
    }

    const paperColor = e.target.closest('[data-paper-color]');
    if (paperColor) {
      draft.paper.color = paperColor.dataset.paperColor;
      refreshAll();
      return;
    }

    if (e.target.closest('[data-margin-toggle]')) {
      draft.paper.margin = !draft.paper.margin;
      refreshAll();
      return;
    }

    const template = e.target.closest('[data-template]');
    if (template) {
      draft.template = template.dataset.template;
      refreshAll();
      return;
    }

    const step = e.target.closest('[data-pages]');
    if (step) {
      draft.pageCount = clampPages(draft.pageCount + Number(step.dataset.pages));
      syncStates();
      renderPreview({ pulse: true });
      return;
    }

    if (e.target.closest('[data-upload-cover]')) {
      const files = await pickFile('image/*');
      if (!files.length) return;
      try {
        const asset = await addImageAsset(files[0]);
        draft.cover.assetId = asset.id;
        draft.cover.art = null;
        draft.cover.showTitle = false;
        if (draft.cover.pattern === 'bloom') draft.cover.pattern = 'none';
        refreshAll();
        toast('自定义封面已铺上，可继续调整颜色与纹样');
      } catch (err) {
        toast(err.message || '封面图片上传失败');
      }
      return;
    }

    if (e.target.closest('[data-remove-cover]')) {
      draft.cover.assetId = null;
      draft.cover.art = null;
      draft.cover.showTitle = true;
      refreshAll();
      return;
    }

    if (e.target.closest('[data-cover-title-toggle]')) {
      draft.cover.showTitle = draft.cover.showTitle === false;
      refreshAll({ pulse: false });
      return;
    }

    if (e.target.closest('[data-create]')) {
      startBinding();
    }
  });

  overlay.addEventListener('input', (e) => {
    if (e.target === titleInput) updateTitle();
    if (e.target.matches('[data-cover-custom]')) {
      draft.cover.art = null;
      draft.cover.showTitle = true;
      draft.cover.color = e.target.value;
      refreshAll();
    }
    if (e.target.matches('[data-paper-custom]')) {
      draft.paper.color = e.target.value;
      refreshAll();
    }
  });

  overlay.addEventListener('change', (e) => {
    if (e.target === pageInput) {
      draft.pageCount = clampPages(e.target.value);
      syncStates();
      renderPreview({ pulse: true });
    }
  });

  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !busy) {
      e.preventDefault();
      close();
    }
  });

  function close({ refocus = true } = {}) {
    if (closed || busy) return;
    closed = true;
    document.removeEventListener('keydown', onGlobalKey, true);
    overlay.classList.add('is-closing');
    window.setTimeout(() => {
      overlay.remove();
      app.removeAttribute('inert');
      document.body.classList.remove('creator-open');
      if (refocus && opener?.focus) opener.focus({ preventScroll: true });
    }, 280);
  }

  function onGlobalKey(e) {
    if (e.key === 'Escape' && !busy) {
      e.preventDefault();
      close();
    }
  }
  document.addEventListener('keydown', onGlobalKey, true);

  function buildCreationScene(config) {
    const fake = draftNotebook(config);
    const pageInk = contrastInk(config.paper.color);
    const rings = Array.from({ length: 6 }, (_, i) => `<span class="cover-ring" style="--i:${i}"></span>`).join('');
    const scene = document.createElement('div');
    scene.className = 'creation-scene';
    scene.innerHTML = `
      <span class="creation-glow" aria-hidden="true"></span>
      <span class="creation-petal creation-petal--1" aria-hidden="true"></span>
      <span class="creation-petal creation-petal--2" aria-hidden="true"></span>
      <span class="creation-petal creation-petal--3" aria-hidden="true"></span>
      <div class="creation-inner">
        <div class="creation-brand">
          <span>${FLOWER_MARK}</span>
          <em>JACARANDA · BINDING ATELIER</em>
        </div>
        <div class="creation-book-wrap">
          <div class="creation-book">
            <div class="creation-pages">
              <span class="creation-page-back creation-page-back--2 paper-surface" ${paperAttrs(config.paper)}></span>
              <span class="creation-page-back creation-page-back--1 paper-surface" ${paperAttrs(config.paper)}></span>
              <div class="creation-page paper-surface" ${paperAttrs(config.paper)}>
                <div class="creation-page-inner" style="color:${pageInk}">
                  <span class="creation-emblem">${FLOWER_MARK}</span>
                  <h3>${esc(fake.title)}</h3>
                  <span class="creation-page-rule"></span>
                  <span class="creation-page-meta">A5 · ${String(config.pageCount).padStart(2, '0')} PAGES</span>
                </div>
              </div>
            </div>
            <div class="creation-cover">
              ${coverMarkup(fake, { size: 'hero', showBinding: false })}
            </div>
            <div class="cover-rings is-live creation-rings" aria-hidden="true">${rings}</div>
          </div>
          <span class="creation-shadow" aria-hidden="true"></span>
        </div>
        <div class="creation-caption">
          <span class="creation-kicker">BINDING YOUR STORY</span>
          <p>正在装订《${esc(fake.title)}》</p>
          <div class="creation-bar"><span></span></div>
        </div>
      </div>
    `;
    return scene;
  }

  async function startBinding() {
    if (busy) return;
    busy = true;
    overlay.classList.add('is-creating');
    document.querySelectorAll('#toast-root .toast').forEach((el) => {
      el.classList.add('is-leaving');
      window.setTimeout(() => el.remove(), 320);
    });

    const config = {
      title: draft.title.trim() || '未命名手帐',
      categoryId: categories.some((c) => c.id === draft.categoryId) ? draft.categoryId : categories[0].id,
      cover: { ...draft.cover },
      binding: draft.binding,
      paper: { ...draft.paper },
      pageCount: clampPages(draft.pageCount),
      template: draft.template,
    };

    const reduce = document.documentElement.classList.contains('reduce-motion')
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const scene = buildCreationScene(config);
    overlay.appendChild(scene);
    requestAnimationFrame(() => scene.classList.add('is-in'));

    try {
      await wait(reduce ? 60 : 820);
      scene.classList.add('is-opening');
      if (!reduce) burstPetals(20, { x: window.innerWidth / 2, y: window.innerHeight * 0.46 });
      await wait(reduce ? 80 : 1080);
      onFinish?.(config);
      scene.classList.add('is-leaving');
      await wait(reduce ? 90 : 560);
    } catch (err) {
      console.error('[creator] binding failed', err);
      toast('装订时遇到一点小问题，请重试');
      busy = false;
      overlay.classList.remove('is-creating');
      scene.remove();
      return;
    }

    closed = true;
    document.removeEventListener('keydown', onGlobalKey, true);
    overlay.remove();
    app.removeAttribute('inert');
    document.body.classList.remove('creator-open');
  }

  titleInput.value = draft.title;
  refreshAll({ pulse: false });
  requestAnimationFrame(() => {
    overlay.classList.add('is-in');
    if (!preset?.title) titleInput.focus({ preventScroll: true });
    else titleInput.focus({ preventScroll: true });
  });
}