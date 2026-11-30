import { esc } from '../core/utils.js';
import { icon } from '../core/icons.js';

export function confirmDialog({
  title = '确认操作',
  message = '',
  detail = '',
  confirmLabel = '确认',
  cancelLabel = '再想想',
  tone = 'danger',
  iconName = 'flame',
} = {}) {
  const host = document.getElementById('overlay-root');
  return new Promise((resolve) => {
    const scrim = document.createElement('div');
    scrim.className = 'dialog-scrim';
    scrim.innerHTML = `
      <div class="dialog dialog--${tone}" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
        <div class="dialog-icon">${icon(iconName, 24)}</div>
        <p class="dialog-kicker">${tone === 'danger' ? 'PLEASE CONFIRM' : 'A SMALL NOTE'}</p>
        <h3 class="dialog-title" id="dlg-title">${esc(title)}</h3>
        <p class="dialog-message">${esc(message)}</p>
        ${detail ? `<p class="dialog-detail">${esc(detail)}</p>` : ''}
        <div class="dialog-actions">
          <button class="btn btn-soft" type="button" data-cancel>${esc(cancelLabel)}</button>
          <button class="btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm>${icon(iconName, 15)}${esc(confirmLabel)}</button>
        </div>
      </div>
    `;
    host.appendChild(scrim);
    const close = (value) => {
      scrim.classList.add('is-leaving');
      document.removeEventListener('keydown', onKey);
      window.setTimeout(() => scrim.remove(), 280);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter' && document.activeElement?.matches?.('[data-confirm]')) close(true);
    };
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim) close(false);
    });
    scrim.querySelector('[data-cancel]').addEventListener('click', () => close(false));
    scrim.querySelector('[data-confirm]').addEventListener('click', () => close(true));
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => {
      scrim.classList.add('is-in');
      scrim.querySelector('[data-confirm]')?.focus({ preventScroll: true });
    });
  });
}