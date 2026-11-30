import {
  getState,
  getSettings,
  updateSettings,
  addCategory,
  getNotebook,
  deleteNotebook,
  restoreNotebook,
  subscribe,
} from '../core/store.js';
import { STARTERS } from '../core/materials.js';
import { FLOWER_MARK, icon } from '../core/icons.js';
import { esc } from '../core/utils.js';
import { coverMarkup } from '../ui/cover.js';
import { confirmDialog } from '../ui/dialog.js';
import { toast } from '../ui/toast.js';
import { burstPetals } from '../ui/petals.js';
import { getCoverCurl, prefetchCoverCurl, buildCoverCurlStage } from '../ui/coverCurl.js';
import { createCoverOpening } from '../ui/coverOpen.js';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

function demoNotebook(starter) {
  return {
    title: starter.title,
    categoryId: starter.categoryId,
    cover: starter.cover,
    binding: starter.binding,
    pages: new Array(starter.pageCount),
    createdAt: Date.now(),
  };
}

function bookMarkup(nb, { style, featured = false, demoStarterId = null, angle = 0 }) {
  const id = esc(nb.id || '');
  const coverColor = esc(nb.cover?.color || '#8C90CB');
  return `
    <article class="start-book ${featured ? 'is-featured' : 'is-echo'}" style="${style};--book-cover:${coverColor}" data-spine="${esc(nb.spineStyle || 'classic')}" data-angle="${angle}"
      ${id ? `data-book="${id}"` : ''} ${demoStarterId ? `data-demo="${esc(demoStarterId)}"` : ''}>
      <div class="start-book-motion">
        <button class="start-book-hit" type="button" data-open-book aria-label="翻开《${esc(nb.title)}》">
          <span class="start-book-depth" aria-hidden="true">
            <span class="start-book-back"></span>
            <span class="start-book-block"></span>
            <span class="start-book-hinge"></span>
          </span>
          <span class="start-book-under" aria-hidden="true">
            <span class="under-emblem">${FLOWER_MARK}</span>
            <span class="under-rule"></span>
            <span class="under-title">${esc(nb.title)}</span>
            <span class="under-meta">JACARANDA · A5</span>
            <span class="under-shade" aria-hidden="true"></span>
          </span>
          <span class="start-book-cover" aria-hidden="true">${coverMarkup(nb, { size: 'hero' })}<span class="cover-inside">${FLOWER_MARK}</span></span>
          <span class="book-shadow" aria-hidden="true"></span>
        </button>
        ${demoStarterId ? '' : `<button class="start-book-del" type="button" data-delete="${id}"
          aria-label="删除《${esc(nb.title)}》" data-tip="删除">${icon('trash', 13)}</button>`}
        ${!demoStarterId && id ? `<button class="start-book-diy" type="button" data-cover-edit="${id}"
          aria-label="编辑《${esc(nb.title)}》的封面" data-tip="封面 DIY">${icon('palette', 13)}</button>` : ''}
        <span class="start-book-label">${esc(nb.title)}</span>
      </div>
    </article>
  `;
}

function newBookMarkup({ style, featured = false, angle = 0 }) {
  return `
    <article class="start-book start-new ${featured ? 'is-featured' : ''}" style="${style};--book-cover:#D8CCB8" data-angle="${angle}">
      <div class="start-book-motion">
        <button class="start-book-hit" type="button" data-new-book aria-label="新建一本手帐">
          <span class="start-book-depth" aria-hidden="true">
            <span class="start-book-back"></span>
            <span class="start-book-block"></span>
            <span class="start-book-hinge"></span>
          </span>
          <span class="start-book-under start-under-blank" aria-hidden="true">
            <span class="under-emblem">${FLOWER_MARK}</span>
            <span class="under-lines"></span>
            <span class="under-shade" aria-hidden="true"></span>
          </span>
          <span class="start-new-cover" aria-hidden="true">
            <span class="newbook-pages"></span>
            <span class="newbook-face">
              <span class="newbook-frame"></span>
              <span class="newbook-plus">${icon('plus', 18)}</span>
              <span class="newbook-bloom">${FLOWER_MARK}</span>
              <span class="newbook-corner">${icon('plus', 12)}</span>
            </span>
            <span class="cover-inside cover-inside--blank">${FLOWER_MARK}</span>
          </span>
          <span class="book-shadow" aria-hidden="true"></span>
        </button>
        <span class="start-book-label">新建手帐</span>
      </div>
    </article>
  `;
}



const FAN_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" aria-hidden="true">
  <rect x="9.5" y="3.8" width="6.6" height="16" rx="1.2" />
  <rect x="4.2" y="5.2" width="6" height="13.6" rx="1.1" transform="rotate(-15 7.2 12)" />
  <rect x="13.8" y="5.2" width="6" height="13.6" rx="1.1" transform="rotate(15 16.8 12)" />
</svg>`;
const SHELF_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" aria-hidden="true">
  <rect x="3.8" y="5.6" width="4.3" height="13.4" rx="0.9" />
  <rect x="9.9" y="3.8" width="4.3" height="15.2" rx="0.9" />
  <rect x="16" y="6.6" width="4.3" height="12.4" rx="0.9" />
  <path d="M3.2 20.4h17.6" opacity=".55" />
</svg>`;

const SPRIG_SVG = `
  <svg class="deco-sprig" viewBox="0 0 240 300" fill="none">
    <g stroke="currentColor" stroke-width="1.1" stroke-linecap="round">
      <path d="M18 292C62 244 92 190 118 136 142 88 172 52 218 22" opacity=".8" />
      <path d="M96 188c-20-8-34-22-42-42 22 2 38 14 42 42Z" opacity=".6" />
      <path d="M114 146c4-22 16-38 36-48-2 22-14 38-36 48Z" opacity=".6" />
      <path d="M140 104c-16-10-26-24-30-44 20 6 32 20 30 44Z" opacity=".5" />
      <path d="M164 68c2-18 12-32 28-40 0 18-9 32-28 40Z" opacity=".5" />
      <g opacity=".5">
        <circle cx="208" cy="34" r="4.2" />
        <circle cx="220" cy="18" r="2.6" />
        <path d="M214 30c4-6 8-10 14-12M212 32c-2-6-2-11 1-16M216 34c6 0 11 1 15 4" />
      </g>
      <circle cx="196" cy="52" r="1.7" opacity=".7" />
      <circle cx="180" cy="64" r="1.3" opacity=".6" />
    </g>
  </svg>`;

export function mountHome({
  initialCategory = 'all',
  onOpenNotebook,
  onCreate,
  onCategoryChange,
}) {
  const el = document.createElement('div');
  el.className = 'start-screen';
  el.setAttribute('role', 'main');

  let activeCategory = initialCategory || 'all';
  let viewMode = getSettings().startView === 'shelf' ? 'shelf' : 'fan';
  let disposed = false;
  let opening = false;
  let deleting = false;
  let viewAnim = null;
  let branchApi = null;
  let branchLoad = null;
  let branchTimer = 0;
  let dissolveApi = null;
  let deleteTl = null;
  let openAnim = null;
  let sceneAnim = null;
  let peekTimer = 0;
  let featuredCoverTimer = 0;
  el.classList.toggle('is-shelf', viewMode === 'shelf');

  el.innerHTML = `
    <h1 class="sr-only">蓝花楹手帐</h1>
    <div class="start-scene">
      <div class="start-branch-visual" data-branch-visual aria-hidden="true">
        <span class="start-branch-glow"></span>
        <span class="start-branch-canvas" data-branch-canvas></span>
      </div>
      <button class="start-branch-action" type="button" data-branch aria-label="轻触枝条，让蓝花楹开花">
        <span class="start-branch-art" aria-hidden="true">${SPRIG_SVG}</span>
        <span class="start-branch-hint" data-branch-hint aria-hidden="true">
          ${icon('sparkle', 12)}<span data-branch-hint-text>轻触枝条 · 等一场花开</span>
        </span>
      </button>
      <div class="start-stage" data-stage></div>
    </div>
    <nav class="start-cats" data-cats aria-label="手帐分类"></nav>
    <div class="start-cat-pop" data-cat-pop id="start-cat-pop" popover="auto" aria-labelledby="start-cat-pop-title">
      <form data-cat-form>
        <label class="start-cat-pop-title" id="start-cat-pop-title" for="start-cat-name">新建分类</label>
        <input class="start-cat-input" id="start-cat-name" data-cat-input maxlength="12" placeholder="例如：旅行手帐" aria-label="分类名称" autocomplete="off" />
        <div class="start-cat-pop-actions">
          <button class="start-cat-cancel" type="button" data-cat-cancel>取消</button>
          <button class="start-cat-confirm" type="submit">添加</button>
        </div>
        <p class="start-cat-error" data-cat-error role="alert"></p>
      </form>
    </div>
    <div class="start-bar">
      <button class="start-icon-btn" type="button" data-sidebar-toggle aria-label="展开或收起侧边栏" aria-expanded="true" data-tip="侧边栏">
        ${icon('panel', 18)}
      </button>
      <div class="start-view-switch" role="group" aria-label="手帐陈列方式">
        <button class="start-view-btn" type="button" data-view="fan" aria-pressed="true">${FAN_ICON}<span>扇形</span></button>
        <button class="start-view-btn" type="button" data-view="shelf" aria-pressed="false">${SHELF_ICON}<span>陈列</span></button>
      </div>
    </div>
  `;

  const stage = el.querySelector('[data-stage]');
  const catsEl = el.querySelector('[data-cats]');
  const catPop = el.querySelector('[data-cat-pop]');
  const catForm = el.querySelector('[data-cat-form]');
  const catInput = el.querySelector('[data-cat-input]');
  const catError = el.querySelector('[data-cat-error]');
  const branchBtn = el.querySelector('[data-branch]');
  const branchVisual = el.querySelector('[data-branch-visual]');
  const branchCanvas = el.querySelector('[data-branch-canvas]');

  function reducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || Boolean(getSettings()?.reducedMotion);
  }

  function ensureBranch() {
    if (disposed) return Promise.resolve(null);
    if (branchApi) return Promise.resolve(branchApi);
    if (branchLoad) return branchLoad;
    branchLoad = import('../ui/branchBloom.js')
      .then(({ createBranchBloom }) => {
        if (disposed || !el.isConnected || !branchBtn || !branchVisual || !branchCanvas) return null;
        branchApi = createBranchBloom({
          action: branchBtn,
          visual: branchVisual,
          canvasHost: branchCanvas,
          reduced: reducedMotion(),
        });
        return branchApi;
      })
      .catch((err) => {
        console.warn('[branch] bloom unavailable', err);
        branchLoad = null;
        return null;
      });
    return branchLoad;
  }

  async function triggerBranch() {
    if (opening || viewAnim || deleting) return;
    const api = await ensureBranch();
    if (!api || disposed) return;
    api.trigger();
  }

  branchBtn?.addEventListener('pointerenter', ensureBranch, { once: true });
  branchBtn?.addEventListener('focus', ensureBranch, { once: true });
  branchBtn?.addEventListener('click', (event) => {
    event.preventDefault();
    triggerBranch();
  });
  branchTimer = window.setTimeout(() => {
    if (!disposed) ensureBranch();
  }, 1600);

  function updateViewButtons() {
    el.querySelectorAll('[data-view]').forEach((btn) => {
      const active = btn.dataset.view === viewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setView(mode, { animate = true, persist = true } = {}) {
    if (opening || deleting || viewAnim) return;
    const next = mode === 'shelf' ? 'shelf' : 'fan';
    if (next === viewMode) return;
    resetCardMotions();
    arcLayout();
    const books = [...stage.querySelectorAll('.start-book')];
    const canAnimate = animate && books.length > 0 && !reducedMotion();
    let state = null;
    if (canAnimate) {
      el.classList.add('is-flipping');
      state = Flip.getState(books);
    }
    viewMode = next;
    el.classList.toggle('is-shelf', viewMode === 'shelf');
    updateViewButtons();
    if (persist) updateSettings({ startView: viewMode });
    if (viewAnim) {
      viewAnim.kill();
      viewAnim = null;
    }
    if (canAnimate) {
      viewAnim = Flip.from(state, {
        duration: 0.85,
        ease: 'power3.inOut',
        stagger: 0.035,
        absolute: false,
        scale: true,
        onComplete: () => {
          el.classList.remove('is-flipping');
          viewAnim = null;
        },
      });
    } else {
      el.classList.remove('is-flipping');
    }
  }

  function closeCatPop() {
    if (!catPop) return;
    if (catPop.matches(':popover-open')) catPop.hidePopover();
    el.classList.remove('is-cat-open');
    catError.textContent = '';
  }

  function validCategory() {
    const state = getState();
    if (activeCategory !== 'all' && !state.categories.some((c) => c.id === activeCategory)) {
      activeCategory = 'all';
      onCategoryChange?.('all');
    }
  }

  function renderCats() {
    if (!catsEl) return;
    const cats = [
      { id: 'all', name: '全部', color: '#8C90CB' },
      ...getState().categories,
    ];
    catsEl.innerHTML = cats.map((c) => `
      <button class="start-cat ${activeCategory === c.id ? 'is-active' : ''}" type="button"
        data-cat="${esc(c.id)}" aria-pressed="${activeCategory === c.id}">
        <span class="start-cat-dot" style="--cat:${esc(c.color || '#8C90CB')}"></span>${esc(c.name)}
      </button>`).join('') + `
      <button class="start-cat-add" type="button" data-cat-add popovertarget="start-cat-pop" aria-label="新建分类">
        ${icon('plus', 12)}<span>新建</span>
      </button>`;
  }

  function setCategory(id, { notify = true } = {}) {
    if (viewAnim || opening) return;
    activeCategory = id || 'all';
    renderScene();
    if (notify) onCategoryChange?.(activeCategory);
  }

  function visibleBooks() {
    const state = getState();
    let books = [...state.notebooks];
    if (activeCategory !== 'all') books = books.filter((nb) => nb.categoryId === activeCategory);
    books.sort((a, b) => b.updatedAt - a.updatedAt);
    return books;
  }


  function arcLayout() {
    const width = el.clientWidth || window.innerWidth;
    const R = Math.max(380, Math.min(940, width * 0.52));
    stage.querySelectorAll('.start-book').forEach((article) => {
      const angle = Number(article.dataset.angle) || 0;
      const rad = (angle * Math.PI) / 180;
      const ox = R * Math.sin(rad);
      const oy = R * (1 - Math.cos(rad)) * 0.62;
      article.style.setProperty('--x', `calc(50% + ${ox.toFixed(1)}px)`);
      article.style.setProperty('--y', `calc(47% + ${oy.toFixed(1)}px)`);
    });
  }

  function baseRotation(article) {
    return parseFloat(article.style.getPropertyValue('--r')) || 0;
  }

  function isArcView() {
    return viewMode === 'fan' && window.innerWidth > 860;
  }

  function baseZ(article) {
    return isArcView() ? (parseFloat(article.style.getPropertyValue('--z')) || 1) : 1;
  }

  function cancelPeekTimer() {
    if (peekTimer) window.clearTimeout(peekTimer);
    peekTimer = 0;
  }

  function schedulePeekHide() {
    cancelPeekTimer();
    peekTimer = window.setTimeout(() => {
      peekTimer = 0;
      peekNew(false);
    }, 160);
  }

  function peekNew(show) {
    if (!isArcView() || opening) return;
    const article = stage.querySelector('.start-book.start-new:not(.is-featured)');
    if (!article) return;
    const motion = article.querySelector('.start-book-motion');
    if (!motion) return;
    cancelPeekTimer();
    gsap.killTweensOf(motion);
    const instant = reducedMotion();
    if (show) {
      const to = {
        x: 34,
        y: -8,
        rotation: -baseRotation(article) * 0.22,
        scale: 1.012,
      };
      if (instant) gsap.set(motion, to);
      else gsap.to(motion, { ...to, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    } else {
      const to = { x: 0, y: 0, rotation: 0, scale: 1 };
      if (instant) gsap.set(motion, to);
      else gsap.to(motion, { ...to, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    }
  }

  function coverCurlKey(article, coverEl) {
    const id = article.dataset.book;
    const nb = id ? getNotebook(id) : null;
    const w = Math.round(coverEl.offsetWidth || 0);
    const h = Math.round(coverEl.offsetHeight || 0);
    const tag = id || article.dataset.demo || 'new';
    return `${tag}:${nb?.updatedAt || 0}:${w}x${h}`;
  }

  function coverElementFor(article) {
    return article.querySelector(article.classList.contains('start-new') ? '.start-new-cover' : '.start-book-cover');
  }

  function prefetchFeaturedCover() {
    const article = stage.querySelector('.start-book.is-featured') || stage.querySelector('.start-book');
    if (!article || !article.isConnected) return;
    const coverEl = coverElementFor(article);
    if (coverEl) prefetchCoverCurl(article, coverEl, coverCurlKey(article, coverEl));
  }

  function scheduleFeaturedCoverPrefetch() {
    window.clearTimeout(featuredCoverTimer);
    featuredCoverTimer = window.setTimeout(() => {
      prefetchFeaturedCover();
      import('../ui/paperTurn.js').catch(() => {});
    }, 900);
  }

  function onCardEnter(e) {
    if (opening || viewAnim || reducedMotion()) return;
    if (window.matchMedia('(hover: none)').matches) return;
    const article = e.currentTarget;
    const motion = article.querySelector('.start-book-motion');
    if (!motion) return;
    const coverEl = coverElementFor(article);
    if (coverEl) prefetchCoverCurl(article, coverEl, coverCurlKey(article, coverEl));
    const isNew = article.classList.contains('start-new') && !article.classList.contains('is-featured');
    const isFeatured = article.classList.contains('is-featured');
    const arc = isArcView();
    if (isNew || isFeatured) cancelPeekTimer();
    gsap.killTweensOf(motion);
    if (arc && isNew) {
      peekNew(true);
      return;
    }
    gsap.set(article, { zIndex: 95 });
    gsap.to(motion, {
      x: 0,
      y: -12,
      rotation: arc ? -baseRotation(article) * 0.32 : 0,
      scale: 1.018,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    if (arc && isFeatured) peekNew(true);
  }

  function onCardLeave(e) {
    if (opening || viewAnim || reducedMotion()) return;
    if (window.matchMedia('(hover: none)').matches) return;
    const article = e.currentTarget;
    const motion = article.querySelector('.start-book-motion');
    if (!motion) return;
    const isNew = article.classList.contains('start-new') && !article.classList.contains('is-featured');
    const isFeatured = article.classList.contains('is-featured');
    const arc = isArcView();
    if (arc && isNew) {
      schedulePeekHide();
      return;
    }
    gsap.to(motion, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
    gsap.set(article, { zIndex: baseZ(article) });
    if (arc && isFeatured) schedulePeekHide();
  }

  function onCardFocusIn(e) {
    if (opening || viewAnim || !isArcView()) return;
    const article = e.currentTarget;
    if (article.classList.contains('start-new') || article.classList.contains('is-featured')) {
      peekNew(true);
    }
  }

  function onCardFocusOut(e) {
    if (opening || viewAnim || !isArcView()) return;
    const article = e.currentTarget;
    if (article.classList.contains('start-new') || article.classList.contains('is-featured')) {
      schedulePeekHide();
    }
  }

  function bindCardInteractions() {
    stage.querySelectorAll('.start-book').forEach((article) => {
      article.addEventListener('pointerenter', onCardEnter);
      article.addEventListener('pointerleave', onCardLeave);
      article.addEventListener('focusin', onCardFocusIn);
      article.addEventListener('focusout', onCardFocusOut);
    });
  }

  function resetCardMotions() {
    cancelPeekTimer();
    stage.querySelectorAll('.start-book').forEach((article) => {
      const motion = article.querySelector('.start-book-motion');
      if (motion) {
        gsap.killTweensOf(motion);
        gsap.set(motion, { clearProps: 'transform,opacity' });
      }
      article.style.removeProperty('z-index');
    });
  }

  function animateSceneIn() {
    const motions = [...stage.querySelectorAll('.start-book-motion')];
    if (!motions.length) return;
    gsap.killTweensOf(motions);
    if (reducedMotion()) {
      gsap.set(motions, { clearProps: 'opacity,transform' });
      return;
    }
    sceneAnim = gsap.fromTo(motions, { y: 26, opacity: 0 }, {
      y: 0,
      opacity: 1,
      duration: 0.8,
      stagger: 0.055,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
  }

  function renderScene() {
    validCategory();
    renderCats();
    const state = getState();
    const books = visibleBooks();
    const entries = [];

    if (!state.notebooks.length && activeCategory === 'all') {
      const starter = STARTERS[0];
      if (starter) entries.push({ kind: 'demo', notebook: demoNotebook(starter), starter });
    } else if (!books.length) {
      entries.push({ kind: 'new', featured: true });
    } else {
      books.forEach((nb, i) => entries.push({ kind: 'book', notebook: nb, featured: i === 0 }));
    }
    if (!(entries.length === 1 && entries[0].kind === 'new')) {
      entries.push({ kind: 'new' });
    }
    if (!entries.length) entries.push({ kind: 'new', featured: true });

    const step = entries.length <= 2 ? 13 : entries.length === 3 ? 11 : entries.length <= 5 ? 9.5 : 8.5;
    let leftCount = 0;
    let rightCount = 0;

    const html = entries.map((entry, i) => {
      const featured = i === 0;
      let angle = 0;
      if (!featured) {
        if (entry.kind === 'new') {
          angle = step * (rightCount + 0.65);
        } else {
          const side = i % 2 === 1 ? -1 : 1;
          if (side < 0) leftCount += 1;
          else rightCount += 1;
          angle = side * step * (side < 0 ? leftCount : rightCount);
        }
      }
      const rank = Math.round(Math.abs(angle) / step);
      const rot = +(angle * 0.9).toFixed(2);
      const z = featured ? 60 : entry.kind === 'new' ? 30 : 50 - rank * 3;
      const style = `--x:50%;--y:47%;--r:${rot}deg;--s:1;--z:${z};--i:${i}`;
      if (entry.kind === 'new') return newBookMarkup({ style, featured, angle });
      if (entry.kind === 'demo') return bookMarkup(entry.notebook, { style, featured, demoStarterId: entry.starter.id, angle });
      return bookMarkup(entry.notebook, { style, featured, angle });
    }).join('');

    stage.querySelectorAll('.start-book-motion').forEach((motion) => gsap.killTweensOf(motion));
    if (sceneAnim) {
      sceneAnim.kill();
      sceneAnim = null;
    }
    cancelPeekTimer();
    stage.innerHTML = `
      <span class="start-fan-glow" aria-hidden="true"></span>
      <span class="start-floor" aria-hidden="true"></span>
      ${html}
    `;
    arcLayout();
    bindCardInteractions();
    animateSceneIn();
    scheduleFeaturedCoverPrefetch();
  }

  function openEntry(article, { create = false } = {}) {
    if (opening || deleting || !article || viewAnim) return;
    opening = true;
    cancelPeekTimer();
    const motion = article.querySelector('.start-book-motion');
    const isNew = article.classList.contains('start-new');
    const cover = article.querySelector(isNew ? '.start-new-cover' : '.start-book-cover');
    const under = article.querySelector('.start-book-under');
    const shade = article.querySelector('.under-shade');
    const shadow = article.querySelector('.book-shadow');
    if (!motion || !cover) {
      opening = false;
      return;
    }
    gsap.killTweensOf(motion);
    article.style.removeProperty('z-index');
    const demoStarterId = article.dataset.demo;
    const id = article.dataset.book;
    const baseRot = isArcView() ? baseRotation(article) : 0;
    const rect = article.getBoundingClientRect();
    const viewRect = el.getBoundingClientRect();
    const pullX = Math.round(((viewRect.left + viewRect.width / 2) - (rect.left + rect.width / 2)) * 0.3);
    article.classList.add('is-opening');
    burstPetals(11, { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.42 });

    const finishOpen = () => {
      opening = false;
      openAnim = null;
      if (create || demoStarterId) {
        gsap.set([motion, cover, under, shade, shadow].filter(Boolean), { clearProps: 'transform,opacity' });
        article.classList.remove('is-opening');
        resetCardMotions();
        if (create) {
          onCreate?.();
          return;
        }
        const starter = STARTERS.find((s) => s.id === demoStarterId);
        onCreate?.(starter || null);
        return;
      }
      if (id) {
        onOpenNotebook?.(id);
        return;
      }
      onCreate?.();
    };

    if (reducedMotion()) {
      finishOpen();
      return;
    }

    if (shade) gsap.set(shade, { opacity: 0.5 });
    const pull = gsap.timeline();
    pull.to(motion, {
      x: pullX,
      y: -34,
      rotation: -baseRot,
      scale: 1.055,
      duration: 0.55,
      ease: 'power3.out',
    }, 0);
    if (under) pull.to(under, { x: 8, y: 2, scale: 1.02, duration: 1.0, ease: 'power2.out' }, 0.15);
    if (shade) pull.to(shade, { opacity: 0, duration: 0.95, ease: 'power2.out' }, 0.2);
    if (shadow) pull.to(shadow, { opacity: 0.38, duration: 0.5 }, 0);
    openAnim = pull;

    let finished = false;
    let coverStage = null;
    let coverDispose = null;
    let coverOpening = null;
    let articleHidden = false;
    const cleanupCover = (restore = true) => {
      if (coverDispose) {
        try { coverDispose(); } catch {}
        coverDispose = null;
      }
      if (coverOpening) {
        coverOpening.dispose();
        coverOpening = null;
      }
      if (coverStage) {
        coverStage.remove();
        coverStage = null;
      }
      if (articleHidden) {
        if (restore) article.style.visibility = '';
        articleHidden = false;
      }
    };
    const done = () => {
      if (finished) return;
      finished = true;
      pull.kill();
      cleanupCover(false);
      finishOpen();
    };

    const rigidOpen = () => {
      if (finished) return;
      const tl = gsap.timeline({ onComplete: done });
      tl.to(cover, {
        rotationY: -64,
        rotationZ: 0.7,
        z: 10,
        duration: 0.42,
        ease: 'power2.out',
      }, 0.02);
      tl.to(cover, {
        rotationY: -150,
        rotationZ: -0.25,
        z: 4,
        duration: 0.5,
        ease: 'power1.inOut',
      }, 0.44);
      tl.to(cover, {
        rotationY: -148,
        rotationZ: 0,
        z: 0,
        duration: 0.16,
        ease: 'power1.out',
      }, 0.94);
      tl.to({}, { duration: 0.18 });
      openAnim = tl;
    };

    const key = coverCurlKey(article, cover);
    const openStartedAt = performance.now();
    let textureTimer = 0;
    Promise.race([
      getCoverCurl(article, cover, key),
      new Promise((resolve) => {
        textureTimer = window.setTimeout(() => resolve(null), 540);
      }),
    ]).then(async (textures) => {
      window.clearTimeout(textureTimer);
      if (disposed || finished || !article.isConnected) return;

      const settleMs = 540 - (performance.now() - openStartedAt);
      if (settleMs > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, settleMs));
      }
      if (disposed || finished || !article.isConnected) return;

      const nbMeta = id
        ? getNotebook(id)
        : demoStarterId ? STARTERS.find((starter) => starter.id === demoStarterId) : null;
      const bookStyle = getComputedStyle(article).getPropertyValue('--book-cover').trim() || '#8C90CB';
      const meta = {
        spineStyle: nbMeta?.spineStyle || (nbMeta?.binding === 'stitch' ? 'stitch' : nbMeta?.binding === 'none' ? 'minimal' : 'classic'),
        binding: nbMeta?.binding || 'rings',
        coverColor: nbMeta?.cover?.color || bookStyle,
      };
      if (!nbMeta) {
        meta.spineStyle = 'minimal';
        meta.binding = 'none';
      }

      const textureData = textures || {
        w: Math.max(120, Math.round(cover.offsetWidth || cover.getBoundingClientRect().width)),
        h: Math.max(160, Math.round(cover.offsetHeight || cover.getBoundingClientRect().height)),
      };
      coverOpening = createCoverOpening({
        underEl: under,
        textures: textureData,
        meta,
        coverRect: cover.getBoundingClientRect(),
      });

      let setProgress = null;
      try {
        if (textures?.front && textures?.inside) {
          const { createPaperEngine } = await import('../ui/paperTurn.js');
          const engine = await createPaperEngine({
            parent: coverOpening.paperParent,
            layoutWidth: coverOpening.size.w * 2,
            layoutHeight: coverOpening.size.h,
            mode: 'cover',
          });
          await engine.show({ front: textures.front, back: textures.inside, dir: 1 });
          coverDispose = () => engine.dispose();
          setProgress = engine.setProgress;
        }
      } catch (err) {
        console.warn('[cover] three turn failed', err);
      }

      if (!setProgress && textures?.front && textures?.inside) {
        const built = buildCoverCurlStage(textures, {
          width: coverOpening.size.w * 2,
          height: coverOpening.size.h,
        });
        if (built) {
          coverOpening.paperParent.appendChild(built.stage);
          coverStage = built.stage;
          setProgress = built.setProgress;
        }
      }

      if (!setProgress) {
        const domCover = coverOpening.attachDomCover(cover);
        if (!domCover) {
          cleanupCover();
          rigidOpen();
          return;
        }
        setProgress = domCover.setProgress;
      }

      coverOpening.reveal();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (disposed || finished || !article.isConnected) {
        cleanupCover();
        return;
      }

      article.style.visibility = 'hidden';
      articleHidden = true;
      coverOpening.start();
      setProgress(0);
      coverOpening.setProgress(0);

      let t = 0;
      let v = 0;
      let raf = 0;
      let last = performance.now();
      const step = (now) => {
        if (finished) return;
        const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
        last = now;
        const k = 42;
        const c = 13.2;
        v += (-k * (t - 1) - c * v) * dt;
        t += v * dt;
        if (Math.abs(t - 1) < 0.004 && Math.abs(v) < 0.04) {
          setProgress(1);
          coverOpening.setProgress(1);
          window.setTimeout(done, 160);
          return;
        }
        const p = Math.max(0, Math.min(1, t));
        setProgress(p);
        coverOpening.setProgress(p);
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      openAnim = {
        kill() {
          pull.kill();
          window.cancelAnimationFrame(raf);
          cleanupCover();
          opening = false;
          openAnim = null;
        },
      };
    }).catch((err) => {
      console.warn('[cover] opening failed', err);
      cleanupCover();
      rigidOpen();
    });
  }

  async function openCoverStudioFor(id) {
    if (opening || deleting || viewAnim) return;
    const notebook = getNotebook(id);
    if (!notebook) return;
    try {
      const { openCoverStudio } = await import('../ui/coverStudio.js');
      openCoverStudio({
        notebook,
        onSaved: () => renderScene(),
      });
    } catch (err) {
      console.warn('[cover-studio] failed', err);
      toast('封面编辑器没有打开，请再试一次');
    }
  }

  function finishDelete(notebook, deleted) {
    if (!deleted) return;
    toast(`《${notebook.title}》已散作花瓣`, {
      actionLabel: '撤销',
      onAction: () => {
        restoreNotebook(deleted.notebook, deleted.index);
        toast('书册已复原', { tone: 'success' });
      },
    });
  }

  async function deleteBook(id, sourceArticle = null) {
    if (opening || deleting || viewAnim) return;
    const nb = getNotebook(id);
    if (!nb) return;
    const ok = await confirmDialog({
      title: `删除《${nb.title}》？`,
      message: '这本书会从桌面移走，里面的纸页也会一起删除。',
      detail: '删除后还有一次撤销机会。',
      confirmLabel: '删除手帐',
      cancelLabel: '先留着',
      iconName: 'trash',
    });
    if (!ok || disposed) return;

    let article = sourceArticle?.isConnected ? sourceArticle : null;
    if (!article) {
      article = [...stage.querySelectorAll('.start-book')].find((node) => node.dataset.book === id) || null;
    }

    if (reducedMotion() || !article) {
      const deleted = deleteNotebook(id);
      finishDelete(nb, deleted);
      return;
    }

    deleting = true;
    el.classList.add('is-deleting');
    const motion = article.querySelector('.start-book-motion');
    const cover = article.querySelector('.start-book-cover') || article.querySelector('.start-new-cover');
    const under = article.querySelector('.start-book-under');
    const depth = article.querySelector('.start-book-depth');
    const coverRect = cover?.getBoundingClientRect();
    const cardRect = article.getBoundingClientRect();

    let dissolve = null;
    try {
      const { createBookDissolve } = await import('../ui/bookDissolve.js');
      if (disposed) return;
      dissolve = createBookDissolve({
        cardRect,
        coverRect,
        coverColor: nb.cover?.color || '#8C90CB',
      });
      dissolveApi = dissolve;
    } catch (err) {
      console.warn('[delete] tri-petal dissolve unavailable', err);
    }

    if (!dissolve) {
      burstPetals(42, { x: cardRect.left + cardRect.width / 2, y: cardRect.top + cardRect.height * 0.45 });
    }

    if (motion || cover) gsap.killTweensOf([motion, cover, under, depth].filter(Boolean));
    const tl = gsap.timeline();
    deleteTl = tl;
    if (cover) {
      tl.to(cover, {
        rotationY: -15,
        x: -7,
        y: -8,
        transformPerspective: 900,
        duration: 0.4,
        ease: 'power2.inOut',
      }, 0);
    }
    if (under) {
      tl.to(under, { x: 18, y: -15, opacity: 0.2, duration: 0.42, ease: 'power2.out' }, 0.03);
    }
    if (depth) {
      tl.to(depth, { x: -12, y: 12, opacity: 0.16, duration: 0.42, ease: 'power2.out' }, 0.03);
    }
    if (motion) {
      tl.to(motion, { y: -38, opacity: 0, scale: 0.9, duration: 0.44, ease: 'power2.in' }, 0.05);
    }
    tl.set(article, { visibility: 'hidden' }, 0.54);

    await new Promise((resolve) => window.setTimeout(resolve, 1750));
    if (disposed) {
      dissolve?.dispose();
      dissolveApi = null;
      tl.kill();
      deleteTl = null;
      return;
    }

    const deleted = deleteNotebook(id);
    finishDelete(nb, deleted);
    if (deleted) {
      tl.progress(1).kill();
      deleteTl = null;
    } else {
      tl.kill();
      deleteTl = null;
      article.style.visibility = '';
      gsap.set([motion, cover, under, depth].filter(Boolean), { clearProps: 'opacity,transform' });
    }

    if (dissolve) {
      await Promise.race([
        dissolve.done.catch(() => {}),
        new Promise((resolve) => window.setTimeout(resolve, 3000)),
      ]);
      dissolve.dispose();
      dissolveApi = null;
    } else {
      await new Promise((resolve) => window.setTimeout(resolve, 900));
    }

    deleting = false;
    el.classList.remove('is-deleting');
  }

  function onClick(e) {
    if (deleting) return;
    if (e.target.closest('[data-sidebar-toggle]')) return;

    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      setView(viewBtn.dataset.view);
      return;
    }

    const catCancel = e.target.closest('[data-cat-cancel]');
    if (catCancel) {
      closeCatPop();
      return;
    }

    const coverEdit = e.target.closest('[data-cover-edit]');
    if (coverEdit) {
      e.stopPropagation();
      openCoverStudioFor(coverEdit.dataset.coverEdit);
      return;
    }

    const del = e.target.closest('[data-delete]');
    if (del) {
      e.stopPropagation();
      deleteBook(del.dataset.delete, del.closest('.start-book'));
      return;
    }

    const cat = e.target.closest('[data-cat]');
    if (cat) {
      setCategory(cat.dataset.cat);
      return;
    }

    const newBook = e.target.closest('[data-new-book]');
    if (newBook) {
      openEntry(newBook.closest('.start-book'), { create: true });
      return;
    }

    const openBtn = e.target.closest('[data-open-book]');
    if (openBtn) {
      openEntry(openBtn.closest('.start-book'));
    }
  }

  el.addEventListener('click', onClick);

  catPop.addEventListener('toggle', (event) => {
    const open = event.newState === 'open';
    el.classList.toggle('is-cat-open', open);
    if (open) {
      catError.textContent = '';
      catInput.value = '';
      window.requestAnimationFrame(() => catInput.focus());
    }
  });

  catForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const result = addCategory(catInput.value);
    if (result.error) {
      catError.textContent = result.error;
      catInput.focus();
      return;
    }
    closeCatPop();
    setCategory(result.category.id);
    toast(`「${result.category.name}」分类已建立`, { tone: 'success' });
  });

  const unsubscribe = subscribe((type) => {
    if (!el.isConnected) return;
    if (['create', 'delete', 'restore', 'categories'].includes(type)) renderScene();
  });

  let fanResizeTimer = 0;
  const fanRO = new ResizeObserver(() => {
    if (viewAnim || opening) return;
    window.clearTimeout(fanResizeTimer);
    fanResizeTimer = window.setTimeout(() => {
      if (!el.isConnected) return;
      arcLayout();
    }, 100);
  });
  fanRO.observe(stage);

  renderScene();
  updateViewButtons();

  return {
    el,
    setCategory,
    refresh: renderScene,
    dispose: () => {
      disposed = true;
      fanRO.disconnect();
      window.clearTimeout(fanResizeTimer);
      window.clearTimeout(featuredCoverTimer);
      cancelPeekTimer();
      if (viewAnim) viewAnim.kill();
      if (openAnim) openAnim.kill();
      if (deleteTl) deleteTl.kill();
      if (dissolveApi) dissolveApi.dispose();
      if (branchTimer) window.clearTimeout(branchTimer);
      if (branchApi) branchApi.dispose();
      if (sceneAnim) sceneAnim.kill();
      stage.querySelectorAll('.start-book-motion').forEach((motion) => gsap.killTweensOf(motion));
      unsubscribe();
    },
  };
}