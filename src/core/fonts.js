import { idbGetAll, idbPut, STORE_FONTS } from './db.js';
import { uid, readFileAsDataUrl } from './utils.js';

export const PRESET_FONTS = [
  {
    value: 'serif',
    name: '宋体雅集',
    hint: '标题 · 正文',
    stack: "'Noto Serif SC', 'Songti SC', Georgia, 'STSong', 'SimSun', serif",
    sample: '花间手帐',
  },
  {
    value: 'sans',
    name: '黑体清朗',
    hint: '简洁 · 现代',
    stack: "'Manrope', 'Noto Sans SC', 'PingFang SC', 'Segoe UI', 'Microsoft YaHei', sans-serif",
    sample: '记录此刻',
  },
  {
    value: 'kai',
    name: '楷书手记',
    hint: '温柔 · 手写感',
    stack: "'Kaiti SC', 'KaiTi', 'STKaiti', 'Noto Serif SC', serif",
    sample: '见字如面',
  },
  {
    value: 'hand',
    name: '毛笔手写',
    hint: '松弛 · 随笔',
    stack: "'Ma Shan Zheng', 'Kaiti SC', 'KaiTi', cursive",
    sample: '山间来信',
  },
  {
    value: 'display',
    name: '英伦衬线',
    hint: '英文 · 标题',
    stack: "'Cormorant Garamond', 'Noto Serif SC', Georgia, 'Songti SC', serif",
    sample: 'Jacaranda',
  },
  {
    value: 'mono',
    name: '打字机',
    hint: '复古 · 标记',
    stack: "'Courier New', 'Courier', 'Noto Serif SC', monospace",
    sample: 'Notes 01',
  },
];

const CUSTOM_PREFIX = 'custom:';
const customFonts = new Map();

function injectFontFace(font) {
  const styleId = `jc-font-${font.id}`;
  if (document.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `@font-face{font-family:"${font.family}";src:url("${font.dataUrl}") format("${font.format || 'truetype'}");font-display:swap;}`;
  document.head.appendChild(style);
}

function formatFromMime(mime, name) {
  if (/woff2/i.test(mime) || /\.woff2$/i.test(name)) return 'woff2';
  if (/woff/i.test(mime) || /\.woff$/i.test(name)) return 'woff';
  if (/opentype/i.test(mime) || /\.otf$/i.test(name)) return 'opentype';
  return 'truetype';
}

export async function initFonts() {
  const records = await idbGetAll(STORE_FONTS);
  records.forEach((record) => {
    customFonts.set(record.id, record);
    injectFontFace(record);
  });
}

export function fontOptions() {
  return [
    ...PRESET_FONTS,
    ...[...customFonts.values()]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((f) => ({
        value: `${CUSTOM_PREFIX}${f.id}`,
        name: f.name,
        hint: '我的字体',
        stack: `"${f.family}", 'Noto Serif SC', serif`,
        sample: '我的字迹',
        custom: true,
      })),
  ];
}

export function fontStack(value) {
  if (!value) return PRESET_FONTS[0].stack;
  if (value.startsWith(CUSTOM_PREFIX)) {
    const font = customFonts.get(value.slice(CUSTOM_PREFIX.length));
    return font ? `"${font.family}", 'Noto Serif SC', serif` : PRESET_FONTS[0].stack;
  }
  return PRESET_FONTS.find((f) => f.value === value)?.stack || PRESET_FONTS[0].stack;
}

export function fontLabel(value) {
  return fontOptions().find((f) => f.value === value)?.name || '宋体雅集';
}

export async function uploadCustomFont(file, displayName) {
  if (!file) throw new Error('没有选择字体文件');
  if (file.size > 18 * 1024 * 1024) throw new Error('字体文件请控制在 18MB 以内');
  if (!/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/.test(file.name) && !file.type.includes('font') && !file.type.includes('opentype')) {
    throw new Error('请选择 TTF / OTF / WOFF 字体文件');
  }
  const dataUrl = await readFileAsDataUrl(file);
  if (typeof dataUrl !== 'string') throw new Error('字体读取失败');
  const id = uid('font').replace(/[^a-zA-Z0-9_-]/g, '');
  const family = `JCFont${id}`;
  const record = {
    id,
    name: (displayName || file.name.replace(/\.(ttf|otf|woff2?)$/i, '')).slice(0, 30),
    family,
    dataUrl,
    format: formatFromMime(file.type, file.name),
    createdAt: Date.now(),
  };
  customFonts.set(id, record);
  injectFontFace(record);
  await idbPut(STORE_FONTS, record);
  window.dispatchEvent(new CustomEvent('jacaranda:assets-changed', { detail: { type: 'font-add', id } }));
  try {
    await document.fonts.load(`16px "${family}"`);
  } catch {
    /* font activates when used */
  }
  return { ...record, value: `${CUSTOM_PREFIX}${id}` };
}

export function customFontCount() {
  return customFonts.size;
}