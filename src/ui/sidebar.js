import {
  getState,
  getSettings,
  addCategory,
  deleteCategory,
  updateSettings,
  categoryCount,
  subscribe,
} from '../core/store.js';
import { STICKERS, stickerMarkup } from '../core/materials.js';
import { FLOWER_MARK, icon } from '../core/icons.js';
import { esc, pickFile, clamp } from '../core/utils.js';
import { addImageAsset, listImageAssets, removeImageAsset } from '../core/media.js';
import { fontOptions, fontStack, uploadCustomFont } from '../core/fonts.js';
import { toast } from './toast.js';
import { confirmDialog } from './dialog.js';

let seq = 0;
const uniqueKey = () => `side${(seq += 1)}`;

export function createSidebar({ onCategorySelect, onCreate, onOpenChange } = {}) {
  const shell = document.getElementById('sidebar-root');
  const app = document.getElementById('app');
  const initial = getSettings();

  shell.innerHTML = `
    <div class="side-scrim" data-side-close></div>
    <aside class="sidebar" aria-label="工作台侧边栏">
      <div class="sidebar-head">
        <div class="side-brand">
          <span class="side-mark" aria-hidden="true">${FLOWER_MARK}</span>
          <span class="side-brand-text">
            <strong>蓝花楹手帐</strong>
            <em>JACARANDA · ATELIER</em>
          </span>
        </div>
        <button class="side-close" type="button" data-side-close aria-label="收起侧边栏">
          ${icon('chevron-left', 17)}
        </button>
      </div>

      <div class="side-tabs" role="tablist" aria-label="侧边栏分区">
        <button class="side-tab is-active" type="button" role="tab" aria-selected="true" data-tab="categories">
          ${icon('folder', 15)}<span>分类</span>
        </button>
        <button class="side-tab" type="button" role="tab" aria-selected="false" data-tab="assets">
          ${icon('sticker', 15)}<span>素材</span>
        </button>
        <button class="side-tab" type="button" role="tab" aria-selected="false" data-tab="settings">
          ${icon('sliders', 15)}<span>设置</span>
        </button>
      </div>

      <div class="side-body">
        <section class="side-panel is-active" data-panel="categories" role="tabpanel">
          <div class="side-panel-head">
            <span class="side-panel-title">我的收藏</span>
            <span class="side-panel-note">COLLECTION</span>
          </div>
          <button class="side-new" type="button" data-create>
            ${icon('plus', 15)} 新建一本手帐
          </button>
          <div class="cat-list" data-cat-list></div>
          <form class="cat-add" data-cat-form>
            <input class="text-input" name="catName" maxlength="12" placeholder="新的分类名称…" aria-label="新的分类名称" />
            <button class="icon-btn" type="submit" aria-label="添加分类" data-tip="添加分类">${icon('plus', 16)}</button>
          </form>
          <div class="side-sep"></div>
          <div class="side-note-card">
            <h4>给灵感一个归处</h4>
            <p>为手帐、笔记与日记建立各自的分类。每本书都会安静地留在本机浏览器中。</p>
          </div>
          <div class="side-shortcuts">
            <span class="side-shortcut">收起侧边栏 <kbd>⌘ / Ctrl + \\</kbd></span>
            <span class="side-shortcut">翻页 <kbd>← →</kbd></span>
            <span class="side-shortcut">撤销 <kbd>Ctrl Z</kbd></span>
          </div>
        </section>

        <section class="side-panel" data-panel="assets" role="tabpanel">
          <div class="side-panel-head">
            <span class="side-panel-title">素材库</span>
            <span class="side-panel-note">MATERIALS</span>
          </div>
          <div class="asset-strip" data-asset-tabs>
            <button class="asset-chip is-active" type="button" data-asset-tab="stickers">贴纸</button>
            <button class="asset-chip" type="button" data-asset-tab="tapes">胶带</button>
            <button class="asset-chip" type="button" data-asset-tab="images">图片</button>
            <button class="asset-chip" type="button" data-asset-tab="fonts">字体</button>
          </div>
          <div data-asset-body></div>
        </section>

        <section class="side-panel" data-panel="settings" role="tabpanel">
          <div class="side-panel-head">
            <span class="side-panel-title">偏好设置</span>
            <span class="side-panel-note">PREFERENCES</span>
          </div>
          <div class="set-list">
            <div class="set-row">
              <div>
                <span class="set-label">花瓣飘落</span>
                <span class="set-desc">蓝花楹花雨背景</span>
              </div>
              <button class="switch" type="button" role="switch" aria-checked="${initial.petals}" data-setting="petals"></button>
            </div>
            <div class="set-slider" data-density-wrap>
              <div class="set-row">
                <span class="set-label">花瓣密度</span>
                <span class="set-range-value" data-density-label>${Math.round(initial.petalDensity * 100)}%</span>
              </div>
              <input class="range" type="range" min="10" max="100" step="5" value="${Math.round(initial.petalDensity * 100)}" data-setting="petalDensity" aria-label="花瓣密度" />
            </div>
            <div class="set-row">
              <div>
                <span class="set-label">减少动态效果</span>
                <span class="set-desc">翻页与创建动效变得更轻</span>
              </div>
              <button class="switch" type="button" role="switch" aria-checked="${initial.reducedMotion}" data-setting="reducedMotion"></button>
            </div>
            <div class="set-row">
              <div>
                <span class="set-label">显示页码</span>
                <span class="set-desc">导出时也保留页码</span>
              </div>
              <button class="switch" type="button" role="switch" aria-checked="${initial.showFolio}" data-setting="showFolio"></button>
            </div>
            <div class="set-row">
              <div>
                <span class="set-label">导出清晰度</span>
                <span class="set-desc">PNG 与 PDF 的渲染倍率</span>
              </div>
              <select class="select" data-setting="exportScale" aria-label="导出清晰度">
                <option value="1" ${initial.exportScale === 1 ? 'selected' : ''}>1×</option>
                <option value="2" ${initial.exportScale === 2 ? 'selected' : ''}>2×</option>
                <option value="3" ${initial.exportScale === 3 ? 'selected' : ''}>3×</option>
              </select>
            </div>
          </div>
          <div class="side-note-card">
            <h4>关于这本工作台</h4>
            <p>书册、贴纸与上传的记忆只保存在当前浏览器。清除站点数据会一并抹去它们，请偶尔导出 PDF 作为备份。</p>
          </div>
          <div class="side-shortcuts">
            <span class="side-shortcut">删除选中元素 <kbd>Delete</kbd></span>
            <span class="side-shortcut">微调位置 <kbd>↑ ↓ ← →</kbd></span>
            <span class="side-shortcut">复制选中元素 <kbd>Ctrl D</kbd></span>
          </div>
        </section>
      </div>

      <div class="side-foot">本地珍藏 · 所有内容仅存于此设备</div>
    </aside>
  `;

  let activeTab = 'categories';
  let assetTab = 'stickers';
  let activeCategory = 'all';
  let mode = 'home';
  let insertHandler = null;
  let artifactSeq = 0;

  const aside = shell.querySelector('.sidebar');
  const catList = shell.querySelector('[data-cat-list]');
  const assetBody = shell.querySelector('[data-asset-body]');
  const densityWrap = shell.querySelector('[data-density-wrap]');

  const isMobile = () => window.innerWidth <= 980;

  function isOpen() {
    return app.classList.contains('sidebar-open');
  }

  function syncScrim() {
    shell.querySelector('.side-scrim')?.classList.toggle('is-visible', isOpen() && isMobile());
  }

  function setOpen(open, { persist = true } = {}) {
    app.classList.toggle('sidebar-open', open);
    document.querySelectorAll('[data-sidebar-toggle]').forEach((btn) => {
      btn.setAttribute('aria-expanded', String(open));
    });
    syncScrim();
    if (persist) updateSettings({ sidebarOpen: open });
    onOpenChange?.(open);
  }

  function setTab(tab) {
    activeTab = tab;
    shell.querySelectorAll('[data-tab]').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    shell.querySelectorAll('[data-panel]').forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === tab);
    });
    if (tab === 'categories') renderCategories();
    if (tab === 'assets') renderAssets();
    if (tab === 'settings') syncSettingsUI();
  }

  function setMode(next) {
    mode = next;
    if (next === 'home') insertHandler = null;
  }

  function setInsertHandler(fn) {
    insertHandler = fn;
  }

  function insertArtifact(payload) {
    if (!insertHandler) {
      toast(mode === 'editor'
        ? '先在页面上点击一下，激活当前纸页后再插入。'
        : '先在书架打开一本手帐，就可以把素材贴入纸页。');
      return;
    }
    insertHandler(payload);
    if (isMobile()) setOpen(false, { persist: false });
  }

  function renderCategories() {
    const state = getState();
    const allCount = state.notebooks.length;
    const rows = [
      `<div class="cat-row">
        <button class="cat-item ${activeCategory === 'all' ? 'is-active' : ''}" type="button" data-cat="all">
          <span class="cat-petal" style="--cat-color:#8a8073">${icon('book', 16)}</span>
          <span class="cat-name">全部书册</span>
          <span class="cat-count">${allCount}</span>
        </button>
      </div>`,
      ...state.categories.map((cat) => {
        const active = activeCategory === cat.id;
        const count = categoryCount(cat.id);
        return `<div class="cat-row">
          <button class="cat-item ${active ? 'is-active' : ''}" type="button" data-cat="${esc(cat.id)}">
            <span class="cat-petal" style="--cat-color:${esc(cat.color)}">${FLOWER_MARK}</span>
            <span class="cat-name">${esc(cat.name)}</span>
            <span class="cat-count">${count}</span>
          </button>
          <button class="cat-del" type="button" data-cat-del="${esc(cat.id)}" data-tip="删除分类" aria-label="删除分类 ${esc(cat.name)}">
            ${icon('x', 12)}
          </button>
        </div>`;
      }),
    ];
    catList.innerHTML = rows.join('');
  }

  function stickerTile(sticker) {
    const visual = sticker.src
      ? `<img class="asset-tile-img" src="${esc(sticker.src)}" alt="" loading="lazy" />`
      : stickerMarkup(sticker, uniqueKey());
    return `<button class="asset-tile" type="button" data-sticker="${esc(sticker.id)}" title="${esc(sticker.name)}" aria-label="插入贴纸 ${esc(sticker.name)}">
      ${visual}
    </button>`;
  }

  function assetSubhead(label, count) {
    return `<div class="asset-subhead"><span>${esc(label)}</span><em>${String(count).padStart(2, '0')}</em></div>`;
  }

  function renderStickers() {
    const stickers = STICKERS.filter((s) => !s.tape);
    const watercolor = stickers.filter((s) => s.style === 'watercolor');
    const ink = stickers.filter((s) => s.style !== 'watercolor');
    assetBody.innerHTML = `
      <div class="side-panel-note" style="margin:0 2px 12px">点击贴纸，贴入当前纸页</div>
      ${watercolor.length ? `${assetSubhead('水彩贴纸', watercolor.length)}<div class="asset-grid asset-grid--two">${watercolor.map(stickerTile).join('')}</div>` : ''}
      ${ink.length ? `${assetSubhead('线稿贴纸', ink.length)}<div class="asset-grid">${ink.map(stickerTile).join('')}</div>` : ''}
    `;
  }

  function renderTapes() {
    const tapes = STICKERS.filter((s) => s.tape);
    const watercolor = tapes.filter((s) => s.style === 'watercolor');
    const ink = tapes.filter((s) => s.style !== 'watercolor');
    const tapeTile = (tape) => `<button class="asset-tape" type="button" data-sticker="${esc(tape.id)}" title="${esc(tape.name)}" aria-label="插入胶带 ${esc(tape.name)}">
      ${tape.src ? `<img class="asset-tape-img" src="${esc(tape.src)}" alt="" loading="lazy" />` : stickerMarkup(tape, uniqueKey())}
    </button>`;

    assetBody.innerHTML = `
      <div class="side-panel-note" style="margin:0 2px 12px">撕一段胶带，压住纸角</div>
      ${watercolor.length ? `${assetSubhead('水彩胶带', watercolor.length)}<div class="asset-tape-list">${watercolor.map(tapeTile).join('')}</div>` : ''}
      ${ink.length ? `${assetSubhead('线稿胶带', ink.length)}<div class="asset-tape-list">${ink.map(tapeTile).join('')}</div>` : ''}
    `;
  }

  function renderImages() {
    const images = listImageAssets();
    assetBody.innerHTML = `
      <div class="side-panel-note" style="margin:0 2px 12px">你的照片与插画会储存在本机</div>
      ${images.length
        ? `<div class="image-grid">${images.map((img) => `
            <div class="image-tile" title="${esc(img.name)}">
              <button class="image-insert" type="button" data-image="${esc(img.id)}" aria-label="插入图片 ${esc(img.name)}">
                <img src="${esc(img.url)}" alt="${esc(img.name)}" loading="lazy" />
              </button>
              <button class="image-tile-del" type="button" data-image-del="${esc(img.id)}" aria-label="从素材库删除 ${esc(img.name)}">${icon('x', 11)}</button>
            </div>`).join('')}</div>`
        : `<div class="asset-empty">${icon('image', 22)}还没有上传图片<br/>拖入照片、扫描件或插画都可以</div>`}
      <div class="asset-upload-row">
        <button class="btn btn-soft btn-sm" type="button" data-upload-image>${icon('upload', 15)} 上传图片</button>
      </div>
    `;
  }

  function renderFonts() {
    const fonts = fontOptions();
    assetBody.innerHTML = `
      <div class="side-panel-note" style="margin:0 2px 12px">选中文字后点击字体即可应用</div>
      <div class="font-list">
        ${fonts.map((font) => `<button class="font-item" type="button" data-font="${esc(font.value)}" aria-label="使用字体 ${esc(font.name)}">
          <span>
            <span class="font-sample" style="font-family:${esc(font.stack)}">${esc(font.sample || '见字如面')}</span>
            <span class="font-name">${esc(font.name)} · ${esc(font.hint || '')}</span>
          </span>
          ${font.custom ? '<span class="font-badge">MY FONT</span>' : ''}
        </button>`).join('')}
      </div>
      <div class="asset-upload-row">
        <button class="btn btn-soft btn-sm" type="button" data-upload-font>${icon('upload', 15)} 上传字体</button>
      </div>
      <div class="side-panel-note" style="margin:12px 2px 0;line-height:1.7">支持 TTF / OTF / WOFF / WOFF2<br/>上传的字体仅在本机加载</div>
    `;
  }

  function renderAssets() {
    shell.querySelectorAll('[data-asset-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.assetTab === assetTab);
    });
    if (assetTab === 'stickers') renderStickers();
    if (assetTab === 'tapes') renderTapes();
    if (assetTab === 'images') renderImages();
    if (assetTab === 'fonts') renderFonts();
  }

  function syncSettingsUI() {
    const settings = getSettings();
    shell.querySelectorAll('[data-setting]').forEach((el) => {
      const key = el.dataset.setting;
      if (key === 'petalDensity') {
        const pct = Math.round(settings.petalDensity * 100);
        el.value = String(pct);
        el.style.setProperty('--fill', `${pct}%`);
        const label = shell.querySelector('[data-density-label]');
        if (label) label.textContent = `${pct}%`;
      } else if (el.tagName === 'SELECT') {
        el.value = String(settings[key]);
      } else if (el.classList.contains('switch')) {
        el.setAttribute('aria-checked', String(Boolean(settings[key])));
      }
    });
    densityWrap.style.opacity = settings.petals ? '1' : '0.45';
    densityWrap.style.pointerEvents = settings.petals ? '' : 'none';
  }

  /* Events */
  shell.addEventListener('click', async (e) => {
    const close = e.target.closest('[data-side-close]');
    if (close) {
      setOpen(false);
      return;
    }

    const tab = e.target.closest('[data-tab]');
    if (tab) {
      setTab(tab.dataset.tab);
      return;
    }

    if (e.target.closest('[data-create]')) {
      onCreate?.();
      if (isMobile()) setOpen(false);
      return;
    }

    const cat = e.target.closest('[data-cat]');
    if (cat) {
      activeCategory = cat.dataset.cat;
      renderCategories();
      onCategorySelect?.(activeCategory);
      if (isMobile()) setOpen(false, { persist: false });
      return;
    }

    const catDel = e.target.closest('[data-cat-del]');
    if (catDel) {
      const state = getState();
      if (state.categories.length <= 1) {
        toast('至少保留一个分类');
        return;
      }
      const id = catDel.dataset.catDel;
      const category = state.categories.find((c) => c.id === id);
      if (!category) return;
      const count = categoryCount(id);
      const ok = await confirmDialog({
        title: `删除「${category.name}」分类？`,
        message: count
          ? `里面的 ${count} 本书会移动到其他分类，书册本身不会消失。`
          : '这个分类还是空的，删除后不可恢复。',
        confirmLabel: '删除分类',
        tone: 'danger',
        iconName: 'trash',
      });
      if (!ok) return;
      const result = deleteCategory(id);
      if (result.error) {
        toast(result.error);
        return;
      }
      activeCategory = 'all';
      renderCategories();
      onCategorySelect?.('all');
      toast(`分类已删除${result.moved ? `，${result.moved} 本书转移至「${result.fallback.name}」` : ''}`);
      return;
    }

    const assetChip = e.target.closest('[data-asset-tab]');
    if (assetChip) {
      assetTab = assetChip.dataset.assetTab;
      renderAssets();
      return;
    }

    const stickerBtn = e.target.closest('[data-sticker]');
    if (stickerBtn) {
      const sticker = STICKERS.find((s) => s.id === stickerBtn.dataset.sticker);
      if (sticker) insertArtifact({ kind: 'sticker', stickerId: sticker.id, name: sticker.name });
      return;
    }

    const imageBtn = e.target.closest('[data-image]');
    if (imageBtn) {
      insertArtifact({ kind: 'image', assetId: imageBtn.dataset.image });
      return;
    }

    const imageDel = e.target.closest('[data-image-del]');
    if (imageDel) {
      const id = imageDel.dataset.imageDel;
      const img = listImageAssets().find((a) => a.id === id);
      const used = getState().notebooks.some((nb) => nb.pages.some((p) => p.elements.some((el) => el.assetId === id)));
      const ok = await confirmDialog({
        title: '从素材库移除这张图片？',
        message: used ? '已经有书页在使用这张图片，移除后对应位置会留白。' : '图片仍会保留在已经导出的文件中。',
        confirmLabel: '移除图片',
        iconName: 'trash',
      });
      if (!ok) return;
      await removeImageAsset(id);
      if (used) window.dispatchEvent(new CustomEvent('jacaranda:assets-changed'));
      toast(`「${img?.name || '图片'}」已从素材库移除`);
      renderAssets();
      return;
    }

    if (e.target.closest('[data-upload-image]')) {
      const files = await pickFile('image/*', true);
      if (!files.length) return;
      let added = 0;
      for (const file of files) {
        try {
          await addImageAsset(file);
          added += 1;
        } catch (err) {
          toast(err.message || '图片上传失败');
        }
      }
      if (added) {
        toast(`${added} 张图片已加入素材库，点击即可插入`);
        assetTab = 'images';
        renderAssets();
      }
      return;
    }

    const fontBtn = e.target.closest('[data-font]');
    if (fontBtn) {
      const font = fontOptions().find((f) => f.value === fontBtn.dataset.font);
      if (font) insertArtifact({ kind: 'font', value: font.value, name: font.name });
      return;
    }

    if (e.target.closest('[data-upload-font]')) {
      const files = await pickFile('.ttf,.otf,.woff,.woff2,font/*');
      if (!files.length) return;
      const file = files[0];
      try {
        const font = await uploadCustomFont(file);
        toast(`「${font.name}」已装进你的字体匣`);
        assetTab = 'fonts';
        renderAssets();
      } catch (err) {
        toast(err.message || '字体上传失败');
      }
      return;
    }

    const switchEl = e.target.closest('[data-setting]');
    if (switchEl && switchEl.classList.contains('switch')) {
      const key = switchEl.dataset.setting;
      const next = switchEl.getAttribute('aria-checked') !== 'true';
      switchEl.setAttribute('aria-checked', String(next));
      updateSettings({ [key]: next });
      syncSettingsUI();
    }
  });

  shell.addEventListener('input', (e) => {
    const range = e.target.closest('[data-setting="petalDensity"]');
    if (!range) return;
    const pct = clamp(Number(range.value), 10, 100);
    range.style.setProperty('--fill', `${pct}%`);
    const label = shell.querySelector('[data-density-label]');
    if (label) label.textContent = `${pct}%`;
    updateSettings({ petalDensity: pct / 100 });
  });

  shell.addEventListener('change', (e) => {
    const select = e.target.closest('select[data-setting="exportScale"]');
    if (!select) return;
    updateSettings({ exportScale: Number(select.value) || 2 });
  });

  shell.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-cat-form]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('input');
    const result = addCategory(input.value);
    if (result.error) {
      toast(result.error);
      input.focus();
      return;
    }
    input.value = '';
    renderCategories();
    toast(`「${result.category.name}」分类已建立`, { tone: 'success' });
    input.focus();
  });

  subscribe((type) => {
    if (['create', 'delete', 'restore', 'categories', 'notebook-saved'].includes(type)) {
      renderCategories();
    }
    if (type === 'settings') syncSettingsUI();
    if (type === 'delete' && activeTab === 'categories') renderCategories();
  });

  window.addEventListener('jacaranda:assets-changed', () => {
    if (activeTab === 'assets' && (assetTab === 'images' || assetTab === 'fonts')) renderAssets();
  });

  window.addEventListener('resize', () => {
    syncScrim();
  });

  renderCategories();
  syncSettingsUI();

  const api = {
    setOpen: (open, options = {}) => setOpen(open, options),
    open: (tab, options = {}) => {
      setOpen(true, options);
      if (tab) setTab(tab);
    },
    close: (options = {}) => setOpen(false, options),
    toggle: () => setOpen(!isOpen()),
    isOpen,
    setTab,
    setMode,
    setInsertHandler,
    setActiveCategory: (id) => {
      activeCategory = id || 'all';
      renderCategories();
    },
    refresh: () => {
      renderCategories();
      if (activeTab === 'assets') renderAssets();
      syncSettingsUI();
    },
  };

  // Initialize open state without persisting it
  const shouldOpen = window.innerWidth > 980 ? Boolean(initial.sidebarOpen) : false;
  setOpen(shouldOpen, { persist: false });

  return api;
}