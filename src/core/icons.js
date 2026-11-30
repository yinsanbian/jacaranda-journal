const PATHS = {
  cursor: '<path d="M5.5 3.2 19 11l-6.1 1.5L10 19.4 5.5 3.2Z"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9.5 4v16"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.6"/><path d="m20 20-4.2-4.2"/>',
  'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  'arrow-up-right': '<path d="M7 17 17 7M8 7h9v9"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  play: '<path d="M8 5.4v13.2L19 12 8 5.4Z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  flame: '<path d="M12 3c1.2 3.2-.6 4.6-2 6-1.6 1.6-2.8 3.2-2.8 5.4A4.8 4.8 0 0 0 12 19.3a4.8 4.8 0 0 0 4.8-4.9c0-1.4-.5-2.6-1.4-3.8-.9-1.2-1.5-2.6-1.4-4.3-1.2.5-2 1.4-2.4 2.5C11.2 7 11.7 5 12 3Z"/><path d="M12 19.3c-1.2 0-2.2-1-2.2-2.3 0-1.2 1-2.2 2.2-3.4 1.2 1.2 2.2 2.2 2.2 3.4 0 1.3-1 2.3-2.2 2.3Z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/>',
  download: '<path d="M12 3.5v11M7.5 10l4.5 4.5L16.5 10M5 20h14"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.4" cy="9.2" r="1.5"/><path d="m21 15.5-4.7-4.7L5 20"/>',
  type: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
  sticker: '<path d="M20 12.2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6.2"/><path d="M20 12.2h-4.8a3 3 0 0 0-3 3V20"/><path d="m9.2 10.4.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8Z"/>',
  layers: '<path d="m12 3 8.5 4.8L12 12.6 3.5 7.8 12 3Z"/><path d="m4.5 12 7.5 4.2 7.5-4.2M4.5 16.2 12 20.4l7.5-4.2"/>',
  undo: '<path d="M9.5 14.5 5 10l4.5-4.5M5 10h9.5a5.5 5.5 0 0 1 0 11H10"/>',
  redo: '<path d="M14.5 14.5 19 10l-4.5-4.5M19 10H9.5a5.5 5.5 0 0 0 0 11H14"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/>',
  'bring-forward': '<path d="M12 3 4 7.5 12 12l8-4.5L12 3Z"/><path d="M4 12.5 12 17l8-4.5M4 17 12 21.5 20 17"/>',
  'send-backward': '<path d="M12 21 4 16.5 12 12l8 4.5L12 21Z"/><path d="M4 11.5 12 7l8 4.5M4 7l8-4.5L20 7"/>',
  bold: '<path d="M7 5h6a4 4 0 0 1 0 8H7V5Zm0 8h6.8a4 4 0 0 1 0 6H7v-6Z"/>',
  italic: '<path d="M10 4h7M7 20h7M14.5 4 9.5 20"/>',
  'align-left': '<path d="M4 6h16M4 12h10M4 18h14"/>',
  'align-center': '<path d="M4 6h16M7 12h10M5 18h14"/>',
  'align-right': '<path d="M4 6h16M10 12h10M6 18h14"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.4a1.8 1.8 0 0 0 1.3-3.1 1.8 1.8 0 0 1 1.3-3.1H18A3.5 3.5 0 0 0 21.5 11 8.3 8.3 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="9.5" cy="7" r="1"/><circle cx="14" cy="6.5" r="1"/><circle cx="17.3" cy="9" r="1"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  lines: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M7 9h10M7 12.5h10M7 16h7"/>',
  dots: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><circle cx="8.5" cy="9" r=".8" fill="currentColor" stroke="none"/><circle cx="12" cy="9" r=".8" fill="currentColor" stroke="none"/><circle cx="15.5" cy="9" r=".8" fill="currentColor" stroke="none"/><circle cx="8.5" cy="12.5" r=".8" fill="currentColor" stroke="none"/><circle cx="12" cy="12.5" r=".8" fill="currentColor" stroke="none"/><circle cx="15.5" cy="12.5" r=".8" fill="currentColor" stroke="none"/><circle cx="8.5" cy="16" r=".8" fill="currentColor" stroke="none"/><circle cx="12" cy="16" r=".8" fill="currentColor" stroke="none"/><circle cx="15.5" cy="16" r=".8" fill="currentColor" stroke="none"/>',
  blank: '<rect x="4" y="4" width="16" height="16" rx="1.5"/>',
  'file-paper': '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v5h4M9 12h6M9 16h6"/>',
  book: '<path d="M4 19.3A2.7 2.7 0 0 1 6.7 17H20"/><path d="M6.7 2H20v20H6.7A2.7 2.7 0 0 1 4 19.3V4.7A2.7 2.7 0 0 1 6.7 2Z"/>',
  folder: '<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19.5H5a1.5 1.5 0 0 1-1.5-1.5v-11.5Z"/>',
  sparkle: '<path d="M12 3c.6 4.3 2.7 6.4 7 7-4.3.6-6.4 2.7-7 7-.6-4.3-2.7-6.4-7-7 4.3-.6 6.4-2.7 7-7Z"/><path d="M19 16c.2 1.6 1 2.4 2.6 2.6-1.6.2-2.4 1-2.6 2.6-.2-1.6-1-2.4-2.6-2.6 1.6-.2 2.4-1 2.6-2.6Z"/>',
  upload: '<path d="M12 16V4M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a1.8 1.8 0 1 1-2.6 2.6l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a1.8 1.8 0 1 1-3.6 0v-.2a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a1.8 1.8 0 1 1-2.6-2.6l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a1.8 1.8 0 1 1 0-3.6h.2a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a1.8 1.8 0 1 1 2.6-2.6l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a1.8 1.8 0 1 1 3.6 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a1.8 1.8 0 1 1 2.6 2.6l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a1.8 1.8 0 1 1 0 3.6h-.2a1.7 1.7 0 0 0-1.4 1Z"/>',
  more: '<circle cx="5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
  expand: '<path d="M9 4H5.8A1.8 1.8 0 0 0 4 5.8V9M15 4h3.2A1.8 1.8 0 0 1 20 5.8V9M9 20H5.8A1.8 1.8 0 0 1 4 18.2V15M15 20h3.2a1.8 1.8 0 0 0 1.8-1.8V15"/>',
  collapse: '<path d="M4 9h3.2A1.8 1.8 0 0 0 9 7.2V4M20 9h-3.2A1.8 1.8 0 0 1 15 7.2V4M4 15h3.2A1.8 1.8 0 0 1 9 16.8V20M20 15h-3.2a1.8 1.8 0 0 0-1.8 1.8V20"/>',
  'rotate-cw': '<path d="M20 5v5h-5"/><path d="M20 10a8 8 0 1 0 .6 4"/>',
  'text-align': '<path d="M4 6h16M4 11h10M4 16h13M4 21h8"/>',
  'font-size': '<path d="M3 20 9.5 4h2L18 20M5.8 14h9.4"/><path d="M17 20h4M19 13v7"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.7"/>',
  'map-pin': '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  'pencil-line': '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 4Z"/><path d="m14.5 6.5 3 3"/>',
  'bookmark': '<path d="M6 3.5h12V21l-6-4-6 4V3.5Z"/>',
  'calendar': '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
  'wing': '<path d="M3 15c4-1 6-4 7-8 1 3 2 5 5 5.5 3 .5 5-.5 6-2 .5 5-2.5 9-8 9-4 0-7.5-1.5-10-4.5Z"/>',
};

export function icon(name, size = 20, extraClass = '') {
  const paths = PATHS[name] || PATHS.sparkle;
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export const FLOWER_MARK = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <g stroke="currentColor" stroke-width="1.3">
    <ellipse cx="32" cy="21" rx="8.4" ry="12" transform="rotate(0 32 32)" fill="currentColor" fill-opacity=".13"/>
    <ellipse cx="32" cy="21" rx="8.4" ry="12" transform="rotate(72 32 32)" fill="currentColor" fill-opacity=".13"/>
    <ellipse cx="32" cy="21" rx="8.4" ry="12" transform="rotate(144 32 32)" fill="currentColor" fill-opacity=".13"/>
    <ellipse cx="32" cy="21" rx="8.4" ry="12" transform="rotate(216 32 32)" fill="currentColor" fill-opacity=".13"/>
    <ellipse cx="32" cy="21" rx="8.4" ry="12" transform="rotate(288 32 32)" fill="currentColor" fill-opacity=".13"/>
    <circle cx="32" cy="32" r="3.1" fill="currentColor" fill-opacity=".65"/>
  </g>
</svg>`;