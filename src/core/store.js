import { debounce } from './utils.js';
import { DEFAULT_CATEGORIES } from './materials.js';
import { createNotebook, normalizeNotebook, createCategory } from './model.js';

const STORAGE_KEY = 'jacaranda.studio.v1';

const DEFAULT_SETTINGS = {
  petals: true,
  petalDensity: 0.55,
  reducedMotion: false,
  sidebarOpen: true,
  startView: 'fan',
  exportScale: 2,
  showFolio: true,
};

let state = {
  version: 1,
  notebooks: [],
  categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  settings: { ...DEFAULT_SETTINGS },
  savedAt: 0,
};

const listeners = new Set();

function emit(type, detail = {}) {
  listeners.forEach((fn) => {
    try {
      fn(type, detail);
    } catch (err) {
      console.warn('[store] listener failed', err);
    }
  });
}

function persistNow() {
  state.savedAt = Date.now();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: state.version,
      notebooks: state.notebooks,
      categories: state.categories,
      settings: state.settings,
      savedAt: state.savedAt,
    }));
  } catch (err) {
    console.warn('[store] save failed', err);
    window.dispatchEvent(new CustomEvent('jacaranda:storage-error', {
      detail: { message: '本地空间不足，最近的修改可能未保存。' },
    }));
  }
}

const persistDebounced = debounce(persistNow, 320);

export function initStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.version = 1;
      state.notebooks = Array.isArray(parsed.notebooks)
        ? parsed.notebooks.map(normalizeNotebook).filter(Boolean)
        : [];
      state.categories = Array.isArray(parsed.categories) && parsed.categories.length
        ? parsed.categories
          .filter((c) => c && c.id && c.name)
          .map((c) => ({ color: '#8C90CB', ...c }))
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      state.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
      state.savedAt = parsed.savedAt || 0;
    }
  } catch (err) {
    console.warn('[store] load failed', err);
  }
  applySettingsToRoot();
  window.addEventListener('jacaranda:storage-error', (event) => {
    emit('storage-error', event.detail || {});
  });
  return state;
}

export function applySettingsToRoot() {
  const root = document.documentElement;
  root.classList.toggle('reduce-motion', Boolean(state.settings.reducedMotion));
  document.documentElement.style.setProperty('--petal-opacity', state.settings.petals ? '1' : '0');
}

export function getState() {
  return state;
}

export function getSettings() {
  return state.settings;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function saveNow() {
  persistDebounced.flush();
  emit('save', { at: state.savedAt });
}

export function touchAndSave() {
  persistDebounced();
  emit('save-pending');
}

export function getNotebook(id) {
  return state.notebooks.find((nb) => nb.id === id) || null;
}

export function createNotebookFromDraft(draft) {
  const notebook = createNotebook({ ...draft, categories: state.categories });
  state.notebooks.unshift(notebook);
  touchAndSave();
  emit('create', { notebook });
  return notebook;
}

export function saveNotebook(notebook, { touch = true } = {}) {
  if (!notebook) return;
  if (touch) notebook.updatedAt = Date.now();
  const index = state.notebooks.findIndex((nb) => nb.id === notebook.id);
  if (index === -1) return;
  state.notebooks[index] = notebook;
  touchAndSave();
  emit('notebook-saved', { notebook });
}

export function deleteNotebook(id) {
  const index = state.notebooks.findIndex((nb) => nb.id === id);
  if (index === -1) return null;
  const [notebook] = state.notebooks.splice(index, 1);
  touchAndSave();
  emit('delete', { notebook, index });
  return { notebook, index };
}

export function restoreNotebook(notebook, index = 0) {
  if (!notebook) return;
  const position = Math.min(Math.max(0, index), state.notebooks.length);
  state.notebooks.splice(position, 0, notebook);
  touchAndSave();
  emit('restore', { notebook });
}

export function addCategory(name) {
  const clean = String(name || '').trim().slice(0, 12);
  if (!clean) return { error: '分类名称不能为空' };
  if (state.categories.some((c) => c.name === clean)) return { error: '已经有同名分类了' };
  const category = createCategory(clean, state.categories.length);
  state.categories.push(category);
  touchAndSave();
  emit('categories', { action: 'add', category });
  return { category };
}

export function deleteCategory(id) {
  if (state.categories.length <= 1) return { error: '至少保留一个分类' };
  const index = state.categories.findIndex((c) => c.id === id);
  if (index === -1) return { error: '分类不存在' };
  const fallback = state.categories.find((c) => c.id !== id);
  let moved = 0;
  state.notebooks.forEach((nb) => {
    if (nb.categoryId === id) {
      nb.categoryId = fallback.id;
      moved += 1;
    }
  });
  state.categories.splice(index, 1);
  touchAndSave();
  emit('categories', { action: 'delete', id, fallback, moved });
  return { fallback, moved };
}

export function updateSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  applySettingsToRoot();
  touchAndSave();
  emit('settings', { settings: state.settings, patch });
}

export function categoryById(id) {
  return state.categories.find((c) => c.id === id) || state.categories[0];
}

export function categoryCount(id) {
  return state.notebooks.filter((nb) => nb.categoryId === id).length;
}