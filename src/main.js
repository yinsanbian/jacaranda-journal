import { initStore, getSettings, getNotebook, createNotebookFromDraft } from './core/store.js';
import { initMedia } from './core/media.js';
import { initFonts } from './core/fonts.js';
import { initPetals } from './ui/petals.js';
import { createSidebar } from './ui/sidebar.js';
import { mountHome } from './screens/home.js';
import { mountEditor } from './screens/editor.js';
import { openCreator } from './screens/creator.js';
import { playIntro } from './screens/intro.js';
import { toast } from './ui/toast.js';

const view = document.getElementById('view');
const app = document.getElementById('app');
const bootEl = document.getElementById('boot');

let sidebar = null;
let currentDispose = null;
let currentScreen = null;
let homeApi = null;
let editorApi = null;
let activeCategory = 'all';

function syncSidebarToggleState() {
  if (!sidebar) return;
  const open = sidebar.isOpen();
  document.querySelectorAll('[data-sidebar-toggle]').forEach((btn) => {
    btn.setAttribute('aria-expanded', String(open));
  });
}

function disposeCurrent() {
  if (currentDispose) {
    try {
      currentDispose();
    } catch (err) {
      console.warn('[app] dispose failed', err);
    }
  }
  currentDispose = null;
  homeApi = null;
  editorApi = null;
}

function openHome({ categoryId = activeCategory, collapseSidebar = false } = {}) {
  disposeCurrent();
  activeCategory = categoryId && categoryId !== 'all' ? categoryId : 'all';
  currentScreen = 'home';
  document.body.dataset.screen = 'home';
  app.classList.remove('is-editor');

  homeApi = mountHome({
    initialCategory: activeCategory,
    onOpenNotebook: (id) => openEditor(id),
    onCreate: (preset) => openCreatorFlow(preset),
    onCategoryChange: (id) => {
      activeCategory = id;
      sidebar?.setActiveCategory(id);
    },
  });
  currentDispose = homeApi.dispose;
  view.replaceChildren(homeApi.el);

  sidebar?.setMode('home');
  sidebar?.setInsertHandler(null);
  sidebar?.setActiveCategory(activeCategory);

  if (window.innerWidth > 980) {
    sidebar?.setOpen(collapseSidebar ? false : Boolean(getSettings().sidebarOpen), { persist: false });
  } else {
    sidebar?.setOpen(false, { persist: false });
  }
  syncSidebarToggleState();
}

function openEditor(id) {
  const nb = getNotebook(id);
  if (!nb) {
    toast('找不到这本手帐了');
    return;
  }
  disposeCurrent();
  currentScreen = 'editor';
  document.body.dataset.screen = 'editor';
  app.classList.add('is-editor');

  editorApi = mountEditor({
    notebook: nb,
    onBack: () => openHome(),
  });
  currentDispose = editorApi.dispose;
  view.replaceChildren(editorApi.el);

  sidebar?.setMode('editor');
  sidebar?.setInsertHandler((item) => editorApi?.insertItem(item));
  sidebar?.setActiveCategory(activeCategory);

  if (window.innerWidth < 1600) {
    sidebar?.setOpen(false, { persist: false });
  }
  syncSidebarToggleState();
}

function openCreatorFlow(preset = null) {
  if (document.querySelector('.creator-overlay')) return;
  openCreator({
    preset,
    defaultCategory: activeCategory !== 'all' ? activeCategory : 'journal',
    onFinish: (config) => {
      const nb = createNotebookFromDraft(config);
      activeCategory = 'all';
      sidebar?.setActiveCategory('all');
      openEditor(nb.id);
      toast(`《${nb.title}》装订完成，已被放进书架`, { tone: 'success', duration: 3200 });
    },
  });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[sw] registration failed', err);
    });
  });
}

function boot() {
  initStore();
  document.body.dataset.screen = 'home';

  const bootReady = Promise.all([initMedia(), initFonts()])
    .catch((err) => console.warn('[boot] media/fonts failed', err));
  const bootFallback = new Promise((resolve) => {
    window.setTimeout(resolve, 1600);
  });

  Promise.race([bootReady, bootFallback])
    .finally(() => {
      initPetals(document.getElementById('petal-canvas'));

      sidebar = createSidebar({
        onCategorySelect: (id) => {
          activeCategory = id || 'all';
          if (currentScreen === 'home' && homeApi) {
            homeApi.setCategory(activeCategory, { notify: false });
          } else if (currentScreen === 'editor') {
            openHome({ categoryId: activeCategory });
          }
        },
        onCreate: () => openCreatorFlow(),
        onOpenChange: () => syncSidebarToggleState(),
      });

      let revealed = false;
      requestAnimationFrame(() => {
        bootEl?.classList.add('is-done');
        window.setTimeout(() => bootEl?.remove(), 900);
      });

      playIntro({
        onReveal: () => {
          revealed = true;
          openHome({ collapseSidebar: true });
        },
      })
        .catch((err) => console.warn('[boot] intro failed', err))
        .finally(() => {
          if (!revealed) openHome({ collapseSidebar: true });
        });
    });
}

document.addEventListener('click', (e) => {
  const toggle = e.target.closest('[data-sidebar-toggle]');
  if (toggle && sidebar) {
    e.preventDefault();
    sidebar.toggle();
  }
});

document.addEventListener('keydown', (e) => {
  if (sidebar && (e.metaKey || e.ctrlKey) && e.key === '\\') {
    e.preventDefault();
    sidebar.toggle();
  }
});

window.addEventListener('jacaranda:open-sidebar', (e) => {
  const tab = e.detail?.tab || 'assets';
  sidebar?.open(tab);
});

window.addEventListener('jacaranda:immersive', (e) => {
  if (!e.detail?.on) return;
  sidebar?.setOpen(false, { persist: false });
  syncSidebarToggleState();
});

window.addEventListener('jacaranda:storage-error', (e) => {
  toast(e.detail?.message || '本地空间不足，最近的修改可能没有保存', { duration: 6000 });
});

window.addEventListener('beforeunload', () => {
  editorApi?.flush();
});

boot();