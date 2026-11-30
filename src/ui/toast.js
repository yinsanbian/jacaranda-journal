import { esc } from '../core/utils.js';

let root = null;

function ensureRoot() {
  root = document.getElementById('toast-root');
  return root;
}

export function toast(message, options = {}) {
  const {
    actionLabel = '',
    onAction = null,
    duration = actionLabel ? 6400 : 3400,
    tone = 'default',
  } = options;
  const host = ensureRoot();
  if (!host) return null;

  const el = document.createElement('div');
  el.className = `toast toast--${tone}`;
  el.innerHTML = `
    <span class="toast-dot" aria-hidden="true"></span>
    <span class="toast-message">${esc(message)}</span>
    ${actionLabel ? `<button class="toast-action" type="button">${esc(actionLabel)}</button>` : ''}
    <button class="toast-close" type="button" aria-label="关闭提示">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  `;

  const dismiss = () => {
    if (!el.isConnected) return;
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 320);
  };

  const action = el.querySelector('.toast-action');
  if (action) {
    action.addEventListener('click', () => {
      try {
        onAction?.();
      } finally {
        dismiss();
      }
    });
  }
  el.querySelector('.toast-close').addEventListener('click', dismiss);

  host.appendChild(el);
  while (host.children.length > 3) host.firstElementChild?.remove();

  requestAnimationFrame(() => el.classList.add('is-in'));
  if (duration > 0) window.setTimeout(dismiss, duration);
  return { dismiss, el };
}