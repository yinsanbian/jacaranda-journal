import {
  getNotebook,
  saveNotebook,
  saveNow,
  categoryById,
  getSettings,
  subscribe,
} from '../core/store.js';
import {
  PAGE_W,
  PAGE_H,
  SPREAD_W,
  makeText,
  makeSticker,
  makeImage,
  makeInk,
  createPage,
  pageHasContent,
} from '../core/model.js';
import {
  STICKER_MAP,
  stickerMarkup,
  PAPER_TYPES,
  PAPER_COLORS,
  TEXT_COLORS,
} from '../core/materials.js';
import { applyPaperStyle, paperVars, paperStyleAttr } from '../ui/paper.js';
import { fontOptions, fontStack } from '../core/fonts.js';
import { FLOWER_MARK, icon } from '../core/icons.js';
import {
  esc,
  clamp,
  uid,
  contrastInk,
  mixColor,
  pickFile,
  wait,
  debounce,
  isTypingTarget,
} from '../core/utils.js';
import { getImageAsset, addImageAsset } from '../core/media.js';
import { confirmDialog } from '../ui/dialog.js';
import { toast } from '../ui/toast.js';
import { exportPagePng, exportSpreadPng, exportNotebookPdf, captureSpreadTexture } from '../core/exporter.js';
import { createStripCurl, STRIP_N } from '../ui/stripCurl.js';
import gsap from 'gsap';

let svgSeq = 0;
const nextSvgKey = () => `ed${(svgSeq += 1)}`;

const pad2 = (n) => String(n).padStart(2, '0');

const SPINE_STYLES = [
  { id: 'classic', name: '经典', desc: '线圈书脊' },
  { id: 'minimal', name: '极简', desc: '细线留白' },
  { id: 'ribbon', name: '丝带', desc: '织纹书脊' },
  { id: 'botanical', name: '花枝', desc: '植物线稿' },
  { id: 'stitch', name: '缝线', desc: '双线装订' },
];

function prefersReducedMotion() {
  return document.documentElement.classList.contains('reduce-motion')
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function paperAttrString(paper) {
  return `data-paper-type="${esc(paper.type)}" data-margin="${paper.margin ? 'true' : 'false'}" style="${paperStyleAttr(paper)}"`;
}

function inkPathD(points) {
  if (!Array.isArray(points) || points.length < 2) return '';
  const n = points.length;
  if (n < 4) {
    const x = Number(points[0]) || 0;
    const y = Number(points[1]) || 0;
    return `M${x.toFixed(1)} ${y.toFixed(1)}l0.1 0`;
  }
  let d = `M${Number(points[0]).toFixed(1)} ${Number(points[1]).toFixed(1)}`;
  for (let i = 2; i < n - 2; i += 2) {
    const x = Number(points[i]);
    const y = Number(points[i + 1]);
    const mx = (x + Number(points[i + 2])) / 2;
    const my = (y + Number(points[i + 3])) / 2;
    d += ` Q${x.toFixed(1)} ${y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  d += ` L${Number(points[n - 2]).toFixed(1)} ${Number(points[n - 1]).toFixed(1)}`;
  return d;
}

function pressureWidth(base, pressure) {
  const p = Math.max(0, Math.min(1, Number(pressure) || 0));
  return Math.max(0.35, Number(base) || 3) * (0.35 + 1.3 * p);
}

function inkRibbonPath(points, widths) {
  const n = Math.floor(points.length / 2);
  if (n < 2) return '';
  const f = (v) => (Math.round(v * 10) / 10).toFixed(1);
  const left = [];
  const right = [];
  for (let i = 0; i < n; i += 1) {
    const x = Number(points[i * 2]);
    const y = Number(points[i * 2 + 1]);
    let tx = 0;
    let ty = 0;
    if (i === 0) {
      tx = Number(points[2]) - x;
      ty = Number(points[3]) - y;
    } else if (i === n - 1) {
      tx = x - Number(points[(n - 2) * 2]);
      ty = y - Number(points[(n - 2) * 2 + 1]);
    } else {
      tx = Number(points[(i + 1) * 2]) - Number(points[(i - 1) * 2]);
      ty = Number(points[(i + 1) * 2 + 1]) - Number(points[(i - 1) * 2 + 1]);
    }
    let len = Math.hypot(tx, ty);
    if (len < 0.0001) {
      tx = 1;
      ty = 0;
      len = 1;
    }
    const nx = -ty / len;
    const ny = tx / len;
    const half = Math.max(0.3, (Number(widths?.[i]) || Number(widths?.[widths.length - 1]) || 3) / 2);
    left.push([x + nx * half, y + ny * half]);
    right.push([x - nx * half, y - ny * half]);
  }
  const commands = (pts) => {
    let d = '';
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${f(mx)} ${f(my)}`;
    }
    const last = pts[pts.length - 1];
    return `${d} L${f(last[0])} ${f(last[1])}`;
  };
  const reversed = [...right].reverse();
  return `M${f(left[0][0])} ${f(left[0][1])}${commands(left)} L${f(right[n - 1][0])} ${f(right[n - 1][1])}${commands(reversed)} Z`;
}

export function mountEditor({ notebook, onBack }) {
  const nb = notebook;
  const initialSettings = getSettings();
  let showFolio = initialSettings.showFolio;

  const pageCount = nb.pages.length;
  const maxSpreadFor = (count) => Math.max(0, Math.ceil(count / 2) - 1);

  let activePage = clamp(Number(nb.view?.activePage) || 0, 0, pageCount - 1);
  let spread = clamp(
    Number.isFinite(nb.view?.spread) ? nb.view.spread : Math.floor(activePage / 2),
    0,
    maxSpreadFor(pageCount),
  );
  if (spread * 2 !== activePage && spread * 2 + 1 !== activePage) {
    activePage = Math.min(spread * 2, pageCount - 1);
  }

  const st = {
    selectedId: null,
    editingId: null,
    editStartText: '',
    editPushed: false,
    lastGroup: {},
    flipping: false,
    busy: false,
    panelOpen: false,
    exportOpen: false,
    dropDepth: 0,
    lastNudge: 0,
    dragGhostActive: false,
    pngScope: 'left',
    pngSpine: true,
    zoom: 1,
    pan: { x: 0, y: 0 },
    fitScale: 0.7,
    tool: 'select',
    inkColor: TEXT_COLORS[0],
    inkWidth: 3,
    pressureEnabled: true,
    inkDrawing: false,
    penDown: false,
    penSeenAt: 0,
    editMode: false,
    noteMode: false,
    toolsOpen: false,
    autoPlaying: false,
    autoAdvancing: false,
  };

  const AUTO_MS = 7000;
  let autoTimer = 0;
  const spreadTextures = new Map();
  const spreadPageSets = new Map();
  const texturePending = new Map();
  let textureEpoch = 0;
  let textureWarmTimer = 0;
  let texturePumpTimer = 0;
  let textureBusy = false;
  let textureQueue = [];
  let curlTurn = null;
  let pagesFromCache = false;
  let preparingCurl = false;

  const history = [];
  const future = [];
  let inkSession = null;
  let singleMode = window.matchMedia('(max-width: 820px)').matches;
  let disposed = false;

  const editor = document.createElement('div');
  editor.className = `editor-screen${singleMode ? ' is-single-page' : ''} is-entering`;

  const cat = categoryById(nb.categoryId);
  const scale = initialSettings.exportScale;
  const bookCover = nb.cover?.color || '#8C90CB';
  const bookDeep = mixColor(bookCover, '#1B1712', 0.34);

  editor.innerHTML = `
    <header class="ed-topbar">
      <div class="ed-topbar-left">
        <button class="icon-btn" type="button" data-ed-back aria-label="回到书架" data-tip="回到书架" data-tip-pos="bottom">${icon('arrow-left', 18)}</button>
        <button class="icon-btn" type="button" data-sidebar-toggle aria-label="展开或收起侧边栏" data-tip="侧边栏" data-tip-pos="bottom">${icon('panel', 18)}</button>
        <span class="ed-topbar-sep" aria-hidden="true"></span>
        <div class="ed-title-wrap">
          <input class="ed-title" maxlength="30" value="${esc(nb.title)}" aria-label="手帐标题" data-ed-title />
          <div class="ed-sub">
            <span class="ed-cat"><i style="--cat:${esc(cat?.color || '#8C90CB')}"></i>${esc(cat?.name || '手帐')}</span>
            <span class="ed-sub-dot" aria-hidden="true"></span>
            <span>A5 · <span data-top-pages>${pageCount}</span> 页</span>
            <span class="ed-sub-dot" aria-hidden="true"></span>
            <span class="ed-save" data-save><i></i><span data-save-text>已保存</span></span>
          </div>
        </div>
      </div>
      <div class="ed-topbar-right">
        <button class="btn btn-soft btn-sm ed-edit-enter" type="button" data-edit-mode aria-pressed="false">${icon('pencil-line', 14)}<span>编辑</span></button>
        <div class="ed-export-wrap">
          <button class="btn btn-primary btn-sm ed-export-btn" type="button" data-export-toggle aria-haspopup="dialog" aria-expanded="false">
            ${icon('download', 14)}<span>导出</span>${icon('chevron-down', 11)}
          </button>
          <div class="ed-export-menu" data-export-menu role="dialog" aria-label="导出设置">
            <div class="ed-menu-head"><span>EXPORT</span><em>导出纸页</em></div>

            <div class="ed-exp-block">
              <div class="ed-exp-title"><span>PNG</span><em data-png-range>当前摊开 · 第 01–02 页</em></div>
              <div class="ed-png-scopes" data-png-scopes></div>
              <label class="ed-spine-opt" data-png-spine-row hidden>
                <input type="checkbox" data-png-spine checked />
                <span class="ed-spine-toggle" aria-hidden="true"><i></i></span>
                <span class="ed-spine-label">保留内书脊</span>
                <em data-png-spine-note>装订环 + 中缝</em>
              </label>
              <button class="btn btn-primary btn-sm ed-exp-action" type="button" data-export="png">
                ${icon('image', 14)}<span>导出 PNG</span><em data-png-desc>第 01 页 · ${scale}×</em>
              </button>
            </div>

            <div class="ed-exp-divider" aria-hidden="true"></div>

            <div class="ed-exp-block">
              <div class="ed-exp-title"><span>PDF</span><em>选择页范围</em></div>
              <div class="ed-pdf-range">
                <span>从</span>
                <input type="number" min="1" max="${pageCount}" value="1" data-pdf-from aria-label="PDF 起始页" />
                <span>页</span>
                <span class="ed-range-arrow" aria-hidden="true">→</span>
                <span>到</span>
                <input type="number" min="1" max="${pageCount}" value="${pageCount}" data-pdf-to aria-label="PDF 结束页" />
                <span>页</span>
              </div>
              <button class="btn btn-primary btn-sm ed-exp-action" type="button" data-export="pdf">
                ${icon('file-paper', 14)}<span>导出 PDF</span><em data-pdf-desc>共 ${pageCount} 页 · ${scale}×</em>
              </button>
            </div>

            <div class="ed-menu-foot">${icon('sparkle', 12)} 可在侧栏设置里调整导出倍率</div>
          </div>
        </div>
      </div>
    </header>

    <div class="ed-stage">
      <div class="ed-drop-veil" aria-hidden="true"><div>${icon('image', 22)}<span>放下图片，贴进这一页</span></div></div>
      <div class="ed-viewport" data-viewport>
        <div class="ed-book-holder" data-holder>
          <div class="ed-book" data-book data-binding="${esc(nb.binding)}" data-spine="${esc(nb.spineStyle || 'classic')}" data-cover-texture="${esc(nb.cover?.texture || 'linen')}" style="--book-cover:${esc(bookCover)};--book-deep:${esc(bookDeep)};">
            <span class="book-cover-board" aria-hidden="true"></span>
            <span class="book-page-block" aria-hidden="true"></span>
            <span class="book-stack" aria-hidden="true"></span>
            <div class="book-side book-side--left" data-side-left></div>
            <div class="book-side book-side--right" data-side-right></div>
            <div class="ed-single-page" data-single></div>
            <span class="book-spine" aria-hidden="true"></span>
            <div class="book-seam" aria-hidden="true"></div>
            <div class="book-binding" data-binding-layer aria-hidden="true"></div>
            <div class="ring-holes" data-ring-holes aria-hidden="true"></div>
            <div class="flip-leaf" data-flip-leaf aria-hidden="true">
              <div class="leaf-face leaf-face--front"><div class="leaf-page" data-leaf-front></div><span class="leaf-shade"></span></div>
              <div class="leaf-face leaf-face--back"><div class="leaf-page" data-leaf-back></div><span class="leaf-shade"></span></div>
            </div>
            <button class="flip-zone flip-zone--prev" type="button" data-flip="-1" aria-label="上一页">
              <span class="flip-fold" aria-hidden="true"></span>
              <span class="flip-arrow">${icon('chevron-left', 15)}</span>
            </button>
            <button class="flip-zone flip-zone--next" type="button" data-flip="1" aria-label="下一页">
              <span class="flip-fold" aria-hidden="true"></span>
              <span class="flip-arrow">${icon('chevron-right', 15)}</span>
            </button>
          </div>
          <span class="book-ground" aria-hidden="true"></span>
        </div>
      </div>

      <div class="ed-toolrail" id="ed-toolrail" role="toolbar" aria-label="编辑工具">
        <div class="toolrail-group">
          <button class="tool-btn is-active" type="button" data-tool="select" data-tip="选择" data-tip-pos="right" aria-label="选择工具">${icon('cursor', 18)}</button>
          <button class="tool-btn" type="button" data-tool="text" data-tip="文字" data-tip-pos="right" aria-label="添加文字">${icon('type', 18)}</button>
          <button class="tool-btn" type="button" data-tool="sticker" data-tip="贴纸" data-tip-pos="right" aria-label="打开贴纸库">${icon('sticker', 18)}</button>
          <button class="tool-btn" type="button" data-tool="image" data-tip="图片" data-tip-pos="right" aria-label="插入图片">${icon('image', 18)}</button>
          <button class="tool-btn" type="button" data-tool="pen" data-tip="手写" data-tip-pos="right" aria-label="手写笔">${icon('pencil-line', 18)}</button>
        </div>
        <span class="toolrail-sep" aria-hidden="true"></span>
        <div class="toolrail-group">
          <button class="tool-btn" type="button" data-undo data-tip="撤销" data-tip-pos="right" aria-label="撤销" disabled>${icon('undo', 18)}</button>
          <button class="tool-btn" type="button" data-redo data-tip="重做" data-tip-pos="right" aria-label="重做" disabled>${icon('redo', 18)}</button>
        </div>
      </div>

      <aside class="ed-pen-panel" data-pen-panel aria-label="手写笔设置" hidden>
        <div class="pen-swatches" data-pen-swatches>
          ${TEXT_COLORS.map((c) => `<button class="pen-swatch" type="button" data-pen-color="${c}" style="--swatch:${c}" aria-label="选择墨色 ${c}"></button>`).join('')}
        </div>
        <span class="pen-sep" aria-hidden="true"></span>
        <div class="pen-widths" data-pen-widths>
          <button class="pen-width-btn" type="button" data-pen-width="1.6" aria-label="细笔"><i style="--w:3px"></i></button>
          <button class="pen-width-btn" type="button" data-pen-width="3" aria-label="中笔"><i style="--w:5px"></i></button>
          <button class="pen-width-btn" type="button" data-pen-width="5.2" aria-label="粗笔"><i style="--w:8px"></i></button>
        </div>
        <span class="pen-sep" aria-hidden="true"></span>
        <button class="pen-pressure is-active" type="button" data-pen-pressure aria-pressed="true" aria-label="笔压感应">压感</button>
        <span class="pen-sep" aria-hidden="true"></span>
        <button class="pen-eraser" type="button" data-pen-eraser aria-pressed="false">橡皮</button>
      </aside>

      <aside class="ed-page-panel" data-page-panel aria-label="纸页设置">
        <header class="pp-head">
          <div>
            <span class="pp-kicker">PAGE &amp; PAPER</span>
            <h3>纸页设置</h3>
          </div>
          <button class="icon-btn" type="button" data-panel-close aria-label="关闭纸页设置">${icon('x', 17)}</button>
        </header>
        <div class="pp-body">
          <div class="pp-current">
            <span>正在整理</span>
            <strong data-pp-page>第 1 页</strong>
            <em data-pp-mode>双页展开</em>
          </div>
          <div class="pp-label">纸张样式</div>
          <div class="pp-paper-grid" data-pp-types></div>
          <div class="pp-label">纸张颜色</div>
          <div class="pp-colors" data-pp-colors></div>
          <div class="pp-row"><span>左侧边线</span><button class="switch" type="button" role="switch" data-pp-margin aria-label="左侧边线"></button></div>
          <button class="btn btn-soft btn-sm pp-apply" type="button" data-pp-apply>应用到全部纸页</button>
          <div class="pp-divider"></div>
          <div class="pp-label">整本页数</div>
          <div class="pp-total-row">
            <button class="pp-step" type="button" data-pp-total-step="-1" aria-label="减少一页">${icon('minus', 13)}</button>
            <div class="pp-total-value"><input type="number" data-pp-total min="2" max="120" aria-label="总页数" /><span>页</span></div>
            <button class="pp-step" type="button" data-pp-total-step="1" aria-label="增加一页">${icon('plus', 13)}</button>
          </div>
          <div class="pp-actions">
            <button class="btn btn-soft btn-sm" type="button" data-pp-duplicate>${icon('copy', 14)} 复制本页</button>
            <button class="btn btn-ghost btn-sm pp-delete" type="button" data-pp-delete>${icon('trash', 14)} 删除本页</button>
          </div>
          <div class="pp-divider"></div>
          <div class="pp-label">书脊线</div>
          <div class="pp-spines" data-pp-spines></div>
          <p class="pp-note">${icon('sparkle', 12)} 纸张、页数与书脊会立即保存到本机</p>
        </div>
      </aside>

      <div class="ed-inspector" data-inspector data-kind="text">
        <div class="ins-inner">
          <div class="ins-kind-wrap">
            <span class="ins-kind" data-ins-kind>文字</span>
            <span class="ins-name" data-ins-name></span>
          </div>
          <span class="ins-sep" aria-hidden="true"></span>
          <div class="ins-group ins-text-only">
            <select class="ins-select ins-font" data-ins-font aria-label="字体"></select>
            <div class="ins-size">
              <button class="ins-btn" type="button" data-ins-size="-1" aria-label="减小字号">${icon('minus', 12)}</button>
              <span data-ins-size-label>22</span>
              <button class="ins-btn" type="button" data-ins-size="1" aria-label="增大字号">${icon('plus', 12)}</button>
            </div>
            <button class="ins-btn ins-bold" type="button" data-ins-bold aria-label="粗体">B</button>
            <button class="ins-btn ins-italic" type="button" data-ins-italic aria-label="斜体">I</button>
            <button class="ins-btn" type="button" data-ins-align aria-label="切换对齐方式">${icon('align-left', 15)}</button>
            <label class="ins-color" title="文字颜色">
              <input type="color" data-ins-text-color aria-label="文字颜色" />
            </label>
          </div>
          <div class="ins-group ins-sticker-only">
            <span class="ins-mini-label ins-sticker-ink">颜色</span>
            <label class="ins-color ins-sticker-ink" title="贴纸颜色">
              <input type="color" data-ins-sticker-color aria-label="贴纸颜色" />
            </label>
            <span class="ins-raster-note">水彩原图 · 颜色固定</span>
            <span class="ins-tape-note">拖右下角调长度</span>
          </div>
          <div class="ins-group ins-image-only">
            <select class="ins-select" data-ins-frame aria-label="图片样式">
              <option value="paper">拍立得边框</option>
              <option value="none">原图</option>
              <option value="round">圆角</option>
            </select>
          </div>
          <span class="ins-sep" aria-hidden="true"></span>
          <div class="ins-group">
            <button class="ins-btn" type="button" data-ins-layer="up" data-tip="上移一层" aria-label="上移一层">${icon('bring-forward', 16)}</button>
            <button class="ins-btn" type="button" data-ins-layer="down" data-tip="下移一层" aria-label="下移一层">${icon('send-backward', 16)}</button>
            <button class="ins-btn" type="button" data-ins-duplicate data-tip="复制" aria-label="复制元素">${icon('copy', 15)}</button>
            <button class="ins-btn ins-danger" type="button" data-ins-delete data-tip="删除" aria-label="删除元素">${icon('trash', 15)}</button>
          </div>
        </div>
      </div>

      <div class="ed-dock" role="toolbar" aria-label="翻页与页面">
        <button class="dock-btn" type="button" data-flip="-1" data-dock-flip="-1" aria-label="上一页">${icon('chevron-left', 17)}</button>
        <button class="dock-pages" type="button" data-panel-toggle aria-haspopup="dialog">
          <span data-dock-pages>01–02</span><em data-dock-total>/ 16</em>
        </button>
        <button class="dock-btn" type="button" data-flip="1" data-dock-flip="1" aria-label="下一页">${icon('chevron-right', 17)}</button>
        <button class="dock-btn ed-autoplay" type="button" data-autoplay aria-label="自动翻页" aria-pressed="false" data-tip="自动翻页">${icon('play', 15)}</button>
        <span class="dock-sep is-edit-only" aria-hidden="true"></span>
        <button class="dock-btn is-edit-only" type="button" data-add-page data-tip="加一页纸" aria-label="加一页纸">${icon('plus', 17)}</button>
        <button class="dock-btn is-edit-only" type="button" data-panel-toggle data-tip="纸张与页面" aria-label="纸张与页面">${icon('sliders', 16)}</button>
      </div>

      <button class="ed-note-toggle" type="button" data-note-mode aria-pressed="false" aria-label="进入全屏笔记">
        ${icon('expand', 15)}<span>全屏</span>
      </button>
      <button class="ed-edit-done" type="button" data-edit-done>${icon('check', 14)}<span>完成</span></button>
      <button class="ed-edit-tools" type="button" data-edit-tools aria-expanded="false" aria-controls="ed-toolrail">
        ${icon('pencil-line', 17)}<span>工具</span>
      </button>

      <button class="ed-zoom-pill" type="button" data-zoom-reset data-zoom-pill aria-label="重置缩放" title="回到适应视图">
        <span data-zoom-label>100%</span><em>适应</em>
      </button>
    </div>
  `;

  const refs = {
    topbar: editor.querySelector('.ed-topbar'),
    title: editor.querySelector('[data-ed-title]'),
    saveWrap: editor.querySelector('[data-save]'),
    saveText: editor.querySelector('[data-save-text]'),
    topPages: editor.querySelector('[data-top-pages]'),
    viewport: editor.querySelector('[data-viewport]'),
    holder: editor.querySelector('[data-holder]'),
    book: editor.querySelector('[data-book]'),
    sideLeft: editor.querySelector('[data-side-left]'),
    sideRight: editor.querySelector('[data-side-right]'),
    single: editor.querySelector('[data-single]'),
    binding: editor.querySelector('[data-binding-layer]'),
    ringHoles: editor.querySelector('[data-ring-holes]'),
    leaf: editor.querySelector('[data-flip-leaf]'),
    leafFront: editor.querySelector('[data-leaf-front]'),
    leafBack: editor.querySelector('[data-leaf-back]'),
    inspector: editor.querySelector('[data-inspector]'),
    panel: editor.querySelector('[data-page-panel]'),
    ppPage: editor.querySelector('[data-pp-page]'),
    ppMode: editor.querySelector('[data-pp-mode]'),
    ppTypes: editor.querySelector('[data-pp-types]'),
    ppColors: editor.querySelector('[data-pp-colors]'),
    ppMargin: editor.querySelector('[data-pp-margin]'),
    ppTotal: editor.querySelector('[data-pp-total]'),
    ppDelete: editor.querySelector('[data-pp-delete]'),
    ppSpines: editor.querySelector('[data-pp-spines]'),
    dockPrev: editor.querySelector('[data-dock-flip="-1"]'),
    dockNext: editor.querySelector('[data-dock-flip="1"]'),
    dockPages: editor.querySelector('[data-dock-pages]'),
    dockTotal: editor.querySelector('[data-dock-total]'),
    undo: editor.querySelector('[data-undo]'),
    redo: editor.querySelector('[data-redo]'),
    zoomPill: editor.querySelector('[data-zoom-pill]'),
    zoomLabel: editor.querySelector('[data-zoom-label]'),
    exportToggle: editor.querySelector('[data-export-toggle]'),
    exportMenu: editor.querySelector('[data-export-menu]'),
    pngScopes: editor.querySelector('[data-png-scopes]'),
    pngSpineRow: editor.querySelector('[data-png-spine-row]'),
    pngSpine: editor.querySelector('[data-png-spine]'),
    pngSpineNote: editor.querySelector('[data-png-spine-note]'),
    pngRange: editor.querySelector('[data-png-range]'),
    pngDesc: editor.querySelector('[data-png-desc]'),
    pngExportBtn: editor.querySelector('[data-export="png"]'),
    pdfFrom: editor.querySelector('[data-pdf-from]'),
    pdfTo: editor.querySelector('[data-pdf-to]'),
    pdfDesc: editor.querySelector('[data-pdf-desc]'),
    pdfExportBtn: editor.querySelector('[data-export="pdf"]'),
    insKind: editor.querySelector('[data-ins-kind]'),
    insName: editor.querySelector('[data-ins-name]'),
    insFont: editor.querySelector('[data-ins-font]'),
    insSizeLabel: editor.querySelector('[data-ins-size-label]'),
    insBold: editor.querySelector('[data-ins-bold]'),
    insItalic: editor.querySelector('[data-ins-italic]'),
    insAlign: editor.querySelector('[data-ins-align]'),
    insTextColor: editor.querySelector('[data-ins-text-color]'),
    insStickerColor: editor.querySelector('[data-ins-sticker-color]'),
    insFrame: editor.querySelector('[data-ins-frame]'),
    insLayerUp: editor.querySelector('[data-ins-layer="up"]'),
    insLayerDown: editor.querySelector('[data-ins-layer="down"]'),
    penPanel: editor.querySelector('[data-pen-panel]'),
    editEnter: editor.querySelector('[data-edit-mode]'),
    editDone: editor.querySelector('[data-edit-done]'),
    noteToggle: editor.querySelector('[data-note-mode]'),
    editTools: editor.querySelector('[data-edit-tools]'),
    autoplay: editor.querySelector('[data-autoplay]'),
  };

  const isSingle = () => editor.classList.contains('is-single-page');
  const currentPage = () => nb.pages[clamp(activePage, 0, nb.pages.length - 1)];
  const nodeFor = (id) => refs.book.querySelector(`.page-el[data-el-id="${CSS.escape(id)}"]`);

  function findContext(id) {
    if (!id) return null;
    for (let p = 0; p < nb.pages.length; p += 1) {
      const index = nb.pages[p].elements.findIndex((el) => el.id === id);
      if (index >= 0) {
        return { el: nb.pages[p].elements[index], page: nb.pages[p], pageIndex: p, index, pages: nb.pages };
      }
    }
    return null;
  }

  function setSaveState(state) {
    if (!refs.saveWrap) return;
    refs.saveWrap.classList.toggle('is-saving', state === 'saving');
    refs.saveText.textContent = state === 'saving' ? '保存中…' : '已保存';
  }

  const debouncedSave = debounce(() => {
    if (disposed) return;
    saveNotebook(nb, { touch: true });
    setSaveState('saved');
  }, 480);

  function markDirty() {
    invalidateSpreadTextures();
    setSaveState('saving');
    debouncedSave();
  }

  function saveView() {
    nb.view = { spread, activePage };
    saveNotebook(nb, { touch: false });
  }

  function flushAll() {
    finishEditing();
    debouncedSave.flush();
    saveView();
    saveNow();
    setSaveState('saved');
  }

  /* ---------- Rendering ---------- */
  function updateEmpty(inner) {
    inner.dataset.empty = inner.innerText.trim() ? 'false' : 'true';
  }

  function tapeSourceUrl(def) {
    if (!def) return '';
    if (def.src) return def.src;
    if (def.__tapeSource) return def.__tapeSource;
    const srcW = def.srcW || def.w;
    const srcH = def.srcH || def.h;
    const svg = def.svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${srcW}" height="${srcH}" `);
    def.__tapeSource = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    return def.__tapeSource;
  }

  function styleTextNode(inner, el) {
    inner.style.fontFamily = fontStack(el.font);
    inner.style.fontSize = `${el.size}px`;
    inner.style.fontWeight = String(el.weight || 400);
    inner.style.fontStyle = el.italic ? 'italic' : 'normal';
    inner.style.color = el.color;
    inner.style.textAlign = el.align || 'left';
    inner.style.lineHeight = String(el.lineHeight || 1.65);
    inner.style.letterSpacing = `${el.letterSpacing || 0}px`;
  }

  function elementNode(el, index, { interactive = true, withSelection = true } = {}) {
    const node = document.createElement('div');
    node.className = `page-el page-el--${el.type}`;
    node.dataset.elId = el.id;
    node.dataset.type = el.type;
    node.style.left = `${el.x}px`;
    node.style.top = `${el.y}px`;
    node.style.width = `${el.w}px`;
    node.style.transform = `rotate(${el.rot || 0}deg)`;
    node.style.zIndex = st.selectedId === el.id ? '900' : String(index + 1);
    node.dataset.order = String(index + 1);

    if (el.type === 'text') {
      const inner = document.createElement('div');
      inner.className = 'el-text';
      inner.textContent = el.text || '';
      styleTextNode(inner, el);
      updateEmpty(inner);
      node.appendChild(inner);
    } else if (el.type === 'sticker') {
      node.style.height = `${el.h}px`;
      const def = STICKER_MAP[el.stickerId];
      const isTape = Boolean(def?.tape);
      if (isTape) node.classList.add('is-tape');
      const wrap = document.createElement('div');
      wrap.className = `el-sticker${isTape ? ' is-tape el-tape-art' : ''}`;
      wrap.style.color = el.color || '#2B2723';
      wrap.style.opacity = String(el.opacity ?? 1);
      if (isTape) {
        const srcW = def.srcW || def.w;
        const srcH = def.srcH || def.h;
        const endWidth = Math.max(10, Math.round((el.h / srcH) * srcW * 0.08));
        wrap.style.borderStyle = 'solid';
        wrap.style.borderColor = 'transparent';
        wrap.style.borderWidth = `0 ${endWidth}px`;
        wrap.style.borderImageSource = `url("${tapeSourceUrl(def)}")`;
        wrap.style.borderImageSlice = '0 8% 0 8% fill';
        wrap.style.borderImageWidth = `0 ${endWidth}px`;
        wrap.style.borderImageRepeat = 'repeat';
      } else if (def?.src) {
        const img = document.createElement('img');
        img.className = 'el-sticker-img';
        img.src = def.src;
        img.alt = '';
        img.draggable = false;
        img.loading = 'eager';
        wrap.appendChild(img);
      } else if (def) {
        wrap.innerHTML = stickerMarkup(def, nextSvgKey());
      }
      node.appendChild(wrap);
    } else if (el.type === 'image') {
      node.style.height = `${el.h}px`;
      const frame = document.createElement('div');
      const frameKind = el.frame || 'paper';
      frame.className = `el-image-inner frame-${frameKind}`;
      const asset = getImageAsset(el.assetId);
      if (asset?.url) {
        const img = document.createElement('img');
        img.src = asset.url;
        img.alt = '';
        img.draggable = false;
        img.loading = 'lazy';
        frame.appendChild(img);
      } else {
        frame.classList.add('is-missing');
        frame.innerHTML = `<div class="asset-missing">${icon('image', 20)}<span>图片已移除</span></div>`;
      }
      node.appendChild(frame);
    } else if (el.type === 'ink') {
      node.style.height = `${el.h}px`;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${el.w} ${el.h}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.display = 'block';
      svg.style.width = '100%';
      svg.style.height = '100%';
      const color = el.color || '#2B2723';
      const opacity = String(el.opacity ?? 1);
      const widths = Array.isArray(el.widths) ? el.widths : [];
      if (widths.length && el.points.length >= 2) {
        svg.setAttribute('opacity', opacity);
        const count = Math.floor(el.points.length / 2);
        if (count < 2) {
          const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          dot.setAttribute('cx', String(el.points[0]));
          dot.setAttribute('cy', String(el.points[1]));
          dot.setAttribute('r', String(Math.max(0.5, (widths[0] || el.width || 3) / 2)));
          dot.setAttribute('fill', color);
          svg.appendChild(dot);
        } else {
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', inkRibbonPath(el.points, widths));
          path.setAttribute('fill', color);
          path.setAttribute('fill-rule', 'nonzero');
          path.setAttribute('stroke', 'none');
          svg.appendChild(path);
          const startCap = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          startCap.setAttribute('cx', String(el.points[0]));
          startCap.setAttribute('cy', String(el.points[1]));
          startCap.setAttribute('r', String(Math.max(0.5, (widths[0] || el.width || 3) / 2)));
          startCap.setAttribute('fill', color);
          const endCap = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          endCap.setAttribute('cx', String(el.points[el.points.length - 2]));
          endCap.setAttribute('cy', String(el.points[el.points.length - 1]));
          endCap.setAttribute('r', String(Math.max(0.5, (widths[widths.length - 1] || el.width || 3) / 2)));
          endCap.setAttribute('fill', color);
          svg.append(startCap, endCap);
        }
      } else {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', inkPathD(el.points));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', String(el.width || 3));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        path.setAttribute('opacity', opacity);
        svg.appendChild(path);
      }
      node.appendChild(svg);
    }

    if (withSelection && interactive) {
      const frame = document.createElement('span');
      frame.className = 'el-frame';
      const rotate = document.createElement('button');
      rotate.type = 'button';
      rotate.className = 'el-handle el-handle--rotate';
      rotate.dataset.handle = 'rotate';
      rotate.setAttribute('aria-label', '旋转元素');
      rotate.innerHTML = icon('rotate-cw', 11);
      const resize = document.createElement('button');
      resize.type = 'button';
      resize.className = 'el-handle el-handle--resize';
      resize.dataset.handle = 'resize';
      resize.setAttribute('aria-label', '缩放元素');
      node.append(frame, rotate, resize);
      if (st.selectedId === el.id) node.classList.add('is-selected');
    }

    if (interactive && st.selectedId === el.id) node.classList.add('is-selected');
    return node;
  }

  function blankSlot(index) {
    const sheet = document.createElement('div');
    const lastPaper = nb.pages[Math.min(index, nb.pages.length - 1)]?.paper || nb.paper || { type: 'grid', color: '#FBF8F1', margin: false };
    sheet.className = `page-sheet paper-surface is-blank page-sheet--${index % 2 === 0 ? 'left' : 'right'}`;
    applyPaperStyle(sheet, lastPaper);
    sheet.innerHTML = `<span class="page-blank-mark" aria-hidden="true">${FLOWER_MARK}</span>`;
    return sheet;
  }

  function pageSlot(index, { interactive = true, withSelection = true } = {}) {
    if (index < 0 || index >= nb.pages.length) return blankSlot(index);
    const page = nb.pages[index];
    const sheet = document.createElement('div');
    sheet.className = `page-sheet paper-surface page-sheet--${index % 2 === 0 ? 'left' : 'right'}`;
    sheet.dataset.pageIndex = String(index);
    applyPaperStyle(sheet, page.paper);

    const content = document.createElement('div');
    content.className = 'page-content';
    content.dataset.pageContent = '';
    page.elements.forEach((el, i) => {
      content.appendChild(elementNode(el, i, { interactive, withSelection }));
    });
    sheet.appendChild(content);

    const gutter = document.createElement('span');
    gutter.className = 'page-gutter';
    sheet.appendChild(gutter);

    if (showFolio) {
      const folio = document.createElement('span');
      folio.className = 'page-folio';
      folio.textContent = pad2(index + 1);
      sheet.appendChild(folio);
    }
    if (interactive && index === activePage) sheet.classList.add('is-active');
    return sheet;
  }

  function renderSpread() {
    finishEditing();
    activePage = clamp(activePage, 0, nb.pages.length - 1);
    spread = clamp(spread, 0, maxSpreadFor(nb.pages.length));
    if (!isSingle() && spread * 2 !== activePage && spread * 2 + 1 !== activePage) {
      spread = Math.floor(activePage / 2);
    }

    if (isSingle()) {
      refs.single.replaceChildren(pageSlot(activePage, { interactive: true }));
      refs.sideLeft.replaceChildren();
      refs.sideRight.replaceChildren();
    } else {
      refs.single.replaceChildren();
      refs.sideLeft.replaceChildren(pageSlot(spread * 2, { interactive: true }));
      refs.sideRight.replaceChildren(pageSlot(spread * 2 + 1, { interactive: true }));
    }

    const visiblePages = isSingle() ? [activePage] : [spread * 2, spread * 2 + 1];
    const selCtx = findContext(st.selectedId);
    if (selCtx && !visiblePages.includes(selCtx.pageIndex)) {
      st.selectedId = null;
      refs.inspector.classList.remove('is-visible');
    }

    syncChrome();
    syncInspector();
    syncPagePanel();
    nb.view = { spread, activePage };
    pagesFromCache = false;
    scheduleSpreadTextureWarm();
  }

  function syncChrome() {
    const len = nb.pages.length;
    const notePaper = currentPage()?.paper?.color || '#FBF8F1';
    editor.style.setProperty('--note-paper', notePaper);
    refs.topPages.textContent = String(len);
    refs.book.classList.toggle('at-first', isSingle() ? activePage === 0 : spread === 0);
    refs.book.classList.toggle('at-last', isSingle() ? activePage === len - 1 : spread >= maxSpreadFor(len));

    if (isSingle()) {
      refs.dockPages.textContent = pad2(activePage + 1);
      refs.dockTotal.textContent = `/ ${pad2(len)}`;
      refs.dockPrev.disabled = activePage === 0;
      refs.dockNext.disabled = activePage >= len - 1;
    } else {
      const left = spread * 2 + 1;
      const right = spread * 2 + 2;
      refs.dockPages.textContent = right <= len ? `${pad2(left)}–${pad2(right)}` : pad2(left);
      refs.dockTotal.textContent = `/ ${pad2(len)}`;
      refs.dockPrev.disabled = spread === 0;
      refs.dockNext.disabled = spread >= maxSpreadFor(len);
    }

    syncExportMenu();
    document.title = `${nb.title || '未命名手帐'} · 蓝花楹手帐`;
  }

  function normalizePngScope() {
    const len = nb.pages.length;
    if (isSingle()) {
      st.pngScope = 'current';
      return;
    }
    const left = spread * 2;
    const right = left + 1;
    const hasLeft = left < len;
    const hasRight = right < len;
    if (!['left', 'right', 'spread'].includes(st.pngScope)) st.pngScope = 'left';
    if (st.pngScope === 'left' && !hasLeft) st.pngScope = hasRight ? 'right' : 'left';
    if (st.pngScope === 'right' && !hasRight) st.pngScope = hasLeft ? 'left' : 'right';
    if (st.pngScope === 'spread' && !(hasLeft && hasRight)) st.pngScope = hasLeft ? 'left' : 'right';
  }

  function resolvePngExport() {
    const len = nb.pages.length;
    if (isSingle()) {
      return { indices: [activePage], label: `第 ${pad2(activePage + 1)} 页` };
    }
    normalizePngScope();
    const left = spread * 2;
    const right = left + 1;
    if (st.pngScope === 'spread' && left < len && right < len) {
      return { indices: [left, right], label: `第 ${pad2(left + 1)}–${pad2(right + 1)} 页` };
    }
    if (st.pngScope === 'right' && right < len) {
      return { indices: [right], label: `第 ${pad2(right + 1)} 页` };
    }
    if (left < len) return { indices: [left], label: `第 ${pad2(left + 1)} 页` };
    if (right < len) return { indices: [right], label: `第 ${pad2(right + 1)} 页` };
    return { indices: [], label: '暂无可导出纸页' };
  }

  function currentPdfRange() {
    const len = nb.pages.length;
    let from = parseInt(refs.pdfFrom?.value, 10);
    let to = parseInt(refs.pdfTo?.value, 10);
    if (!Number.isFinite(from)) from = 1;
    if (!Number.isFinite(to)) to = len;
    from = clamp(from, 1, len);
    to = clamp(to, from, len);
    return { from, to };
  }

  function updatePdfSummary() {
    if (!refs.pdfDesc) return;
    const { from, to } = currentPdfRange();
    const scaleValue = getSettings().exportScale;
    refs.pdfDesc.textContent = `${from === to ? `第 ${from} 页` : `${from}–${to} 页`} · ${scaleValue}×`;
    if (refs.pdfExportBtn) refs.pdfExportBtn.disabled = nb.pages.length === 0;
  }

  function syncExportMenu() {
    if (!refs.exportMenu) return;
    const len = nb.pages.length;
    const scaleValue = getSettings().exportScale;
    normalizePngScope();

    if (isSingle()) {
      refs.pngScopes.innerHTML = `<button class="ed-png-scope is-active" type="button" data-png-scope="current">当前页 <em>${pad2(activePage + 1)}</em></button>`;
      refs.pngRange.textContent = `当前页 · 第 ${pad2(activePage + 1)} 页`;
    } else {
      const left = spread * 2;
      const right = left + 1;
      const hasLeft = left < len;
      const hasRight = right < len;
      refs.pngScopes.innerHTML = `
        <button class="ed-png-scope ${st.pngScope === 'left' ? 'is-active' : ''}" type="button" data-png-scope="left" ${hasLeft ? '' : 'disabled'}>左页 <em>${hasLeft ? pad2(left + 1) : '—'}</em></button>
        <button class="ed-png-scope ${st.pngScope === 'right' ? 'is-active' : ''}" type="button" data-png-scope="right" ${hasRight ? '' : 'disabled'}>右页 <em>${hasRight ? pad2(right + 1) : '—'}</em></button>
        <button class="ed-png-scope ed-png-scope--spread ${st.pngScope === 'spread' ? 'is-active' : ''}" type="button" data-png-scope="spread" ${hasLeft && hasRight ? '' : 'disabled'}>双页拼接</button>
      `;
      refs.pngRange.textContent = hasLeft && hasRight
        ? `当前摊开 · 第 ${pad2(left + 1)}–${pad2(right + 1)} 页`
        : hasLeft ? `当前摊开 · 第 ${pad2(left + 1)} 页` : '当前摊开';
    }

    const target = resolvePngExport();
    const showSpine = target.indices.length > 1;
    if (refs.pngSpineRow) refs.pngSpineRow.hidden = !showSpine;
    if (refs.pngSpine) refs.pngSpine.checked = st.pngSpine;
    if (refs.pngSpineNote) {
      const style = nb.spineStyle || 'classic';
      refs.pngSpineNote.textContent = style === 'classic'
        ? (nb.binding === 'rings' ? '装订环 + 中缝' : nb.binding === 'stitch' ? '缝线 + 中缝' : '中缝')
        : style === 'minimal' ? '细线书脊'
          : style === 'ribbon' ? '丝带书脊'
            : style === 'botanical' ? '花枝书脊' : '缝线书脊';
    }
    refs.pngDesc.textContent = target.indices.length
      ? `${target.label}${target.indices.length > 1 ? `拼接 · ${st.pngSpine ? '含书脊' : '无书脊'}` : ''} · ${scaleValue}×`
      : `暂无可导出纸页`;
    refs.pngExportBtn.disabled = target.indices.length === 0;

    refs.pdfFrom.max = String(len);
    refs.pdfTo.max = String(len);
    const range = currentPdfRange();
    if (refs.pdfFrom.value !== String(range.from)) refs.pdfFrom.value = String(range.from);
    if (refs.pdfTo.value !== String(range.to)) refs.pdfTo.value = String(range.to);
    updatePdfSummary();
  }

  function showInspector(el) {
    const kindNames = { text: '文字', sticker: '贴纸', image: '图片', ink: '手写' };
    refs.inspector.dataset.kind = el.type;
    refs.inspector.classList.add('is-visible');
    refs.insKind.textContent = kindNames[el.type] || '元素';
    refs.insName.textContent = el.type === 'sticker' ? `· ${STICKER_MAP[el.stickerId]?.name || ''}` : '';
    refs.inspector.dataset.kind = el.type;

    if (el.type === 'text') {
      refs.inspector.dataset.sticker = 'ink';
      refs.inspector.dataset.tape = 'false';
      const options = fontOptions();
      const current = options.some((f) => f.value === el.font) ? el.font : 'serif';
      refs.insFont.innerHTML = options.map((f) => `<option value="${esc(f.value)}" ${f.value === current ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
      refs.insSizeLabel.textContent = String(el.size);
      refs.insBold.classList.toggle('is-on', Number(el.weight) >= 600);
      refs.insItalic.classList.toggle('is-on', Boolean(el.italic));
      refs.insAlign.innerHTML = icon(`align-${el.align || 'left'}`, 15);
      refs.insTextColor.value = el.color || TEXT_COLORS[0];
    } else if (el.type === 'sticker') {
      const def = STICKER_MAP[el.stickerId];
      refs.inspector.dataset.sticker = def?.src ? 'raster' : 'ink';
      refs.inspector.dataset.tape = def?.tape ? 'true' : 'false';
      refs.insStickerColor.value = el.color || '#2B2723';
    } else if (el.type === 'image') {
      refs.inspector.dataset.sticker = 'ink';
      refs.inspector.dataset.tape = 'false';
      refs.insFrame.value = el.frame || 'paper';
    }

    const ctx = findContext(el.id);
    if (ctx) {
      refs.insLayerUp.disabled = ctx.index >= ctx.page.elements.length - 1;
      refs.insLayerDown.disabled = ctx.index <= 0;
    }
  }

  function syncInspector() {
    const ctx = findContext(st.selectedId);
    if (!ctx) {
      refs.inspector.classList.remove('is-visible');
      return;
    }
    showInspector(ctx.el);
  }

  function selectElement(id) {
    st.selectedId = id;
    refs.book.querySelectorAll('.page-el.is-selected').forEach((n) => {
      n.classList.remove('is-selected');
      if (n.dataset.order) n.style.zIndex = n.dataset.order;
    });
    const node = nodeFor(id);
    if (node) {
      node.classList.add('is-selected');
      node.style.zIndex = '900';
    }
    syncInspector();
  }

  function deselect() {
    st.selectedId = null;
    refs.book.querySelectorAll('.page-el.is-selected').forEach((n) => {
      n.classList.remove('is-selected');
      if (n.dataset.order) n.style.zIndex = n.dataset.order;
    });
    refs.inspector.classList.remove('is-visible');
  }

  function syncInkPanel() {
    if (!refs.penPanel) return;
    refs.penPanel.querySelectorAll('[data-pen-color]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.penColor.toLowerCase() === st.inkColor.toLowerCase());
    });
    refs.penPanel.querySelectorAll('[data-pen-width]').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.penWidth) === Number(st.inkWidth));
    });
    const eraser = refs.penPanel.querySelector('[data-pen-eraser]');
    if (eraser) {
      eraser.classList.toggle('is-active', st.tool === 'eraser');
      eraser.setAttribute('aria-pressed', String(st.tool === 'eraser'));
    }
  }

  function setTool(tool = 'select') {
    if (st.inkDrawing) return;
    const next = tool === 'pen' || tool === 'eraser' ? tool : 'select';
    st.tool = next;
    const penMode = next !== 'select';
    editor.classList.toggle('is-pen-mode', penMode);
    editor.classList.toggle('is-eraser-mode', next === 'eraser');
    editor.querySelectorAll('[data-tool]').forEach((btn) => {
      const active = penMode ? btn.dataset.tool === 'pen' : btn.dataset.tool === 'select';
      btn.classList.toggle('is-active', active);
    });
    if (refs.penPanel) refs.penPanel.hidden = !penMode;
    if (penMode) {
      finishEditing();
      deselect();
    }
    syncInkPanel();
  }

  function syncAutoPlay() {
    if (!refs.autoplay) return;
    refs.autoplay.innerHTML = icon(st.autoPlaying ? 'pause' : 'play', 15);
    refs.autoplay.classList.toggle('is-playing', st.autoPlaying);
    refs.autoplay.setAttribute('aria-pressed', String(st.autoPlaying));
    const label = st.autoPlaying ? '暂停自动翻页' : '自动翻页';
    refs.autoplay.setAttribute('aria-label', label);
    refs.autoplay.dataset.tip = label;
  }

  function canAutoAdvance() {
    return isSingle()
      ? activePage < nb.pages.length - 1
      : spread < maxSpreadFor(nb.pages.length);
  }

  function stopAutoPlay({ end = false, silent = false } = {}) {
    window.clearTimeout(autoTimer);
    autoTimer = 0;
    const wasPlaying = st.autoPlaying;
    st.autoPlaying = false;
    st.autoAdvancing = false;
    syncAutoPlay();
    if (end && wasPlaying && !silent) toast('已到最后一页，自动翻页已停止', { duration: 2200 });
  }

  function scheduleAutoPlay() {
    window.clearTimeout(autoTimer);
    autoTimer = 0;
    if (!st.autoPlaying || st.editMode) return;
    if (!canAutoAdvance()) {
      stopAutoPlay({ end: true });
      return;
    }
    autoTimer = window.setTimeout(async () => {
      autoTimer = 0;
      if (!st.autoPlaying || st.editMode) return;
      if (st.exportOpen || st.panelOpen || st.flipping || st.busy) {
        scheduleAutoPlay();
        return;
      }
      if (!canAutoAdvance()) {
        stopAutoPlay({ end: true });
        return;
      }
      st.autoAdvancing = true;
      try {
        await flipPage(1);
      } finally {
        st.autoAdvancing = false;
      }
      if (!st.autoPlaying || st.editMode) return;
      if (!canAutoAdvance()) {
        stopAutoPlay({ end: true });
        return;
      }
      scheduleAutoPlay();
    }, AUTO_MS);
  }

  function toggleAutoPlay() {
    if (st.editMode) return;
    if (st.autoPlaying) {
      stopAutoPlay();
      return;
    }
    if (!canAutoAdvance()) {
      toast('已经到最后一页了', { duration: 2000 });
      return;
    }
    st.autoPlaying = true;
    syncAutoPlay();
    scheduleAutoPlay();
  }

  function syncEditTools() {
    if (!refs.editTools) return;
    refs.editTools.setAttribute('aria-expanded', String(st.toolsOpen));
    const label = refs.editTools.querySelector('span');
    if (label) label.textContent = st.toolsOpen ? '收起' : '工具';
    editor.classList.toggle('is-tools-open', st.toolsOpen && st.editMode);
  }

  function toggleEditTools() {
    if (!st.editMode) return;
    st.toolsOpen = !st.toolsOpen;
    syncEditTools();
  }

  function noteSingleWanted() {
    if (!st.noteMode) return window.matchMedia('(max-width: 820px)').matches;
    const w = window.innerWidth;
    const h = window.innerHeight;
    return w <= 820 || h < 520 || w / h < 0.95;
  }

  function syncPageLayout() {
    const nextSingle = noteSingleWanted();
    if (!st.noteMode) singleMode = nextSingle;
    if (nextSingle === isSingle()) {
      scheduleFit();
      return;
    }
    editor.classList.toggle('is-single-page', nextSingle);
    if (!nextSingle) spread = Math.floor(activePage / 2);
    renderSpread();
    scheduleFit();
  }

  function syncNoteModeUI() {
    if (!refs.noteToggle) return;
    const on = st.noteMode;
    refs.noteToggle.setAttribute('aria-pressed', String(on));
    refs.noteToggle.setAttribute('aria-label', on ? '退出全屏笔记' : '进入全屏笔记');
    refs.noteToggle.innerHTML = on
      ? `${icon('collapse', 15)}<span>退出</span>`
      : `${icon('expand', 15)}<span>全屏</span>`;
  }

  function setNoteMode(on) {
    const next = Boolean(on);
    if (!st.editMode || next === st.noteMode || st.flipping || st.busy || st.inkDrawing) return;
    st.noteMode = next;
    editor.classList.toggle('is-note-mode', next);
    if (next) {
      st.toolsOpen = false;
      syncEditTools();
      openPanel(false);
      closeExportMenu();
      setTool('select');
      deselect();
      finishEditing();
      resetZoom();
    }
    syncPageLayout();
    syncNoteModeUI();
    scheduleFit();
    if (next) {
      window.requestAnimationFrame(() => refs.noteToggle?.focus({ preventScroll: true }));
    } else {
      window.requestAnimationFrame(() => refs.noteToggle?.focus({ preventScroll: true }));
    }
  }

  function setEditMode(on) {
    const next = Boolean(on);
    if (next === st.editMode || st.flipping || st.busy) return;
    st.editMode = next;
    st.toolsOpen = false;
    if (!next && st.noteMode) {
      st.noteMode = false;
      editor.classList.remove('is-note-mode');
      resetZoom();
    }
    editor.classList.toggle('is-edit-mode', next);
    syncNoteModeUI();
    syncEditTools();
    refs.editEnter?.setAttribute('aria-pressed', String(next));
    if (next) {
      cancelTextureWarmup();
      stopAutoPlay({ silent: true });
      closeExportMenu();
      openPanel(false);
      finishEditing();
      setTool('select');
      deselect();
      if (pagesFromCache) {
        pagesFromCache = false;
        renderSpread();
      }
      window.dispatchEvent(new CustomEvent('jacaranda:immersive', { detail: { on: true } }));
      window.requestAnimationFrame(() => refs.editTools?.focus());
    } else {
      finishEditing();
      setTool('select');
      deselect();
      openPanel(false);
      editor.classList.remove('is-tools-open');
      scheduleSpreadTextureWarm(450);
      window.requestAnimationFrame(() => refs.editEnter?.focus());
    }
    if (!next) syncPageLayout();
    scheduleFit();
    syncChrome();
  }

  /* ---------- Paper panel ---------- */
  function buildPagePanel() {
    const page = currentPage();
    refs.ppTypes.innerHTML = PAPER_TYPES.map((p) => `<button class="pp-paper ${p.id === page.paper.type ? 'is-active' : ''}" type="button" data-pp-type="${p.id}">
      <span class="pp-paper-mini paper-mini paper-surface" data-mini-type="${p.id}" ${paperAttrString({ ...page.paper, type: p.id })}></span>
      <span class="pp-paper-name">${p.name}</span>
    </button>`).join('');
    refs.ppColors.innerHTML = `
      ${PAPER_COLORS.map((c) => `<button class="color-dot ${c.value.toLowerCase() === page.paper.color.toLowerCase() ? 'is-active' : ''}" type="button" style="--dot:${c.value}" data-pp-color="${c.value}" title="${esc(c.name)}" aria-label="纸张颜色 ${esc(c.name)}"></button>`).join('')}
      <label class="color-dot color-dot--custom" title="自定义纸张颜色" aria-label="自定义纸张颜色">
        <input type="color" value="${page.paper.color}" data-pp-custom />
      </label>
    `;
  }

  function syncPagePanel() {
    const page = currentPage();
    if (!page) return;
    refs.ppPage.textContent = `第 ${activePage + 1} 页`;
    refs.ppMode.textContent = isSingle() ? '单页阅读' : '双页展开';
    refs.ppTypes.querySelectorAll('[data-pp-type]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.ppType === page.paper.type);
      const mini = btn.querySelector('.pp-paper-mini');
      if (mini) {
        const vars = paperVars({ ...page.paper, type: btn.dataset.ppType });
        Object.entries(vars).forEach(([key, value]) => mini.style.setProperty(key, value));
      }
    });
    refs.ppColors.querySelectorAll('[data-pp-color]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.ppColor.toLowerCase() === page.paper.color.toLowerCase());
    });
    const custom = refs.ppColors.querySelector('[data-pp-custom]');
    if (custom) custom.value = page.paper.color;
    refs.ppColors.querySelector('.color-dot--custom')?.classList.toggle('is-active', !PAPER_COLORS.some((c) => c.value.toLowerCase() === page.paper.color.toLowerCase()));
    if (refs.ppSpines) {
      if (!refs.ppSpines.children.length) {
        refs.ppSpines.innerHTML = SPINE_STYLES.map((style) => `
          <button class="pp-spine" type="button" data-spine-style="${style.id}" title="${esc(style.desc)}">
            <span class="pp-spine-mini pp-spine-mini--${style.id}" aria-hidden="true"></span>
            <span class="pp-spine-name">${esc(style.name)}</span>
          </button>
        `).join('');
      }
      refs.ppSpines.querySelectorAll('[data-spine-style]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.spineStyle === (nb.spineStyle || 'classic'));
      });
    }
    refs.ppMargin.setAttribute('aria-checked', String(Boolean(page.paper.margin)));
    refs.ppTotal.value = String(nb.pages.length);
    refs.ppDelete.disabled = nb.pages.length <= 2;
    refs.ppDelete.title = nb.pages.length <= 2 ? '至少保留两页纸' : '删除当前页';
  }

  function openPanel(open) {
    st.panelOpen = open;
    editor.classList.toggle('page-panel-open', open);
    if (open) syncPagePanel();
    scheduleFit();
  }

  /* ---------- History ---------- */
  function snapshot() {
    return JSON.stringify(nb.pages);
  }

  function updateHistoryButtons() {
    refs.undo.disabled = history.length === 0;
    refs.redo.disabled = future.length === 0;
  }

  function pushHistory() {
    history.push(snapshot());
    if (history.length > 60) history.shift();
    future.length = 0;
    st.lastGroup = {};
    updateHistoryButtons();
  }

  function pushGrouped(key, ms = 900) {
    const now = Date.now();
    const last = st.lastGroup?.[key] || 0;
    if (now - last > ms) pushHistory();
    st.lastGroup = { ...(st.lastGroup || {}), [key]: now };
  }

  function undo() {
    if (!history.length || st.busy) return;
    finishEditing();
    deselect();
    future.push(snapshot());
    const prev = JSON.parse(history.pop());
    nb.pages = prev;
    clampView();
    markDirty();
    renderSpread();
    updateHistoryButtons();
  }

  function redo() {
    if (!future.length || st.busy) return;
    finishEditing();
    deselect();
    history.push(snapshot());
    const next = JSON.parse(future.pop());
    nb.pages = next;
    clampView();
    markDirty();
    renderSpread();
    updateHistoryButtons();
  }

  function clampView() {
    activePage = clamp(activePage, 0, nb.pages.length - 1);
    spread = clamp(spread, 0, maxSpreadFor(nb.pages.length));
    if (!isSingle() && spread * 2 !== activePage && spread * 2 + 1 !== activePage) {
      spread = Math.floor(activePage / 2);
    }
    if (st.selectedId && !findContext(st.selectedId)) st.selectedId = null;
  }

  /* ---------- Editing ---------- */
  function startEditingText(id, { push = true } = {}) {
    const ctx = findContext(id);
    if (!ctx || ctx.el.type !== 'text') return;
    if (st.editingId && st.editingId !== id) finishEditing();
    const node = nodeFor(id);
    const inner = node?.querySelector('.el-text');
    if (!inner) return;
    st.editingId = id;
    st.editStartText = ctx.el.text;
    st.editPushed = push;
    if (push) pushHistory();
    st.selectedId = id;
    node.classList.add('is-selected', 'is-editing');
    inner.setAttribute('contenteditable', 'plaintext-only');
    inner.classList.add('is-live');
    updateEmpty(inner);
    inner.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(inner);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    inner.addEventListener('input', onEditInput);
    inner.addEventListener('keydown', onEditKeydown);
    inner.addEventListener('blur', onEditBlur, { once: true });
    syncInspector();
  }

  function onEditInput(e) {
    updateEmpty(e.currentTarget);
  }

  function onEditKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.currentTarget.blur();
    }
    e.stopPropagation();
  }

  function onEditBlur(e) {
    const inner = e.currentTarget;
    const id = st.editingId;
    if (!id) return;
    const ctx = findContext(id);
    const text = (inner.innerText || '').replace(/\u00a0/g, ' ').replace(/\n+$/, '');
    inner.removeEventListener('input', onEditInput);
    inner.removeEventListener('keydown', onEditKeydown);
    inner.removeAttribute('contenteditable');
    inner.classList.remove('is-live');
    nodeFor(id)?.classList.remove('is-editing');
    st.editingId = null;

    if (!ctx) return;
    if (!text.trim()) {
      const page = ctx.page;
      page.elements.splice(ctx.index, 1);
      nodeFor(id)?.remove();
      if (st.selectedId === id) {
        st.selectedId = null;
        refs.inspector.classList.remove('is-visible');
      }
      markDirty();
      return;
    }
    ctx.el.text = text;
    if (text !== st.editStartText) {
      markDirty();
    } else if (st.editPushed && history.length) {
      history.pop();
      updateHistoryButtons();
    }
    updateEmpty(inner);
    syncInspector();
  }

  function finishEditing() {
    const active = document.activeElement;
    if (st.editingId && active?.isContentEditable) {
      active.blur();
    } else if (st.editingId) {
      st.editingId = null;
    }
  }

  /* ---------- Actions ---------- */
  function addTextAt(x, y) {
    finishEditing();
    const page = currentPage();
    const ink = contrastInk(page.paper.color);
    const el = makeText({
      x: clamp(Math.round(x), 10, PAGE_W - 90),
      y: clamp(Math.round(y), 10, PAGE_H - 70),
      w: 300,
      text: '',
      font: 'serif',
      size: 24,
      color: ink,
      letterSpacing: 0,
    });
    pushHistory();
    page.elements.push(el);
    st.selectedId = el.id;
    markDirty();
    renderSpread();
    requestAnimationFrame(() => startEditingText(el.id, { push: false }));
  }

  function addTextCenter() {
    addTextAt(PAGE_W / 2 - 150, 280);
  }

  function insertSticker(stickerId) {
    const def = STICKER_MAP[stickerId];
    if (!def) return;
    finishEditing();
    const page = currentPage();
    const el = makeSticker(stickerId, {
      x: Math.round((PAGE_W - def.w) / 2),
      y: Math.round(PAGE_H * 0.36),
      color: contrastInk(page.paper.color),
      rot: def.tape ? Math.round((Math.random() * 8 - 4) * 10) / 10 : Math.round((Math.random() * 4 - 2) * 10) / 10,
    });
    pushHistory();
    page.elements.push(el);
    st.selectedId = el.id;
    markDirty();
    renderSpread();
  }

  async function insertImages(files, { pageIndex = activePage, at = null } = {}) {
    if (!files?.length) return;
    const assets = [];
    for (const file of files) {
      try {
        assets.push(await addImageAsset(file));
      } catch (err) {
        toast(err.message || '图片添加失败');
      }
    }
    if (!assets.length) return;
    finishEditing();
    activePage = clamp(pageIndex, 0, nb.pages.length - 1);
    if (!isSingle()) spread = Math.floor(activePage / 2);
    const page = currentPage();
    pushHistory();
    let lastId = null;
    assets.forEach((asset, i) => {
      const ratio = asset.h && asset.w ? asset.h / asset.w : 1;
      let w = 300;
      let h = w * ratio;
      if (h > 430) {
        h = 430;
        w = h / ratio;
      }
      const baseX = at ? at.x - w / 2 : (PAGE_W - w) / 2;
      const baseY = at ? at.y - h / 2 : 200;
      const img = makeImage(asset, {
        x: clamp(Math.round(baseX + i * 16), -w * 0.6, PAGE_W - w * 0.25),
        y: clamp(Math.round(baseY + i * 16), 0, PAGE_H - h * 0.5),
        w: Math.round(w),
        h: Math.round(h),
        frame: 'paper',
      });
      page.elements.push(img);
      lastId = img.id;
    });
    st.selectedId = lastId;
    markDirty();
    renderSpread();
    toast(assets.length > 1 ? `${assets.length} 张图片已贴上纸页` : '图片已贴上纸页', { duration: 2200 });
  }

  function applyFontToSelected(fontValue) {
    const ctx = findContext(st.selectedId);
    if (!ctx || ctx.el.type !== 'text') return false;
    finishEditing();
    pushHistory();
    ctx.el.font = fontValue;
    markDirty();
    renderSpread();
    selectElement(ctx.el.id);
    return true;
  }

  function insertItem(item) {
    if (!item) return;
    if (!st.editMode) {
      toast('点右上角「编辑」后再贴入素材', { duration: 2200 });
      return;
    }
    if (item.kind === 'sticker') {
      insertSticker(item.stickerId);
      return;
    }
    if (item.kind === 'image') {
      const asset = getImageAsset(item.assetId);
      if (!asset) {
        toast('这张图片已不在素材库');
        return;
      }
      finishEditing();
      const page = currentPage();
      const ratio = asset.h && asset.w ? asset.h / asset.w : 1;
      let w = 300;
      let h = w * ratio;
      if (h > 430) { h = 430; w = h / ratio; }
      pushHistory();
      const img = makeImage(asset, {
        x: Math.round((PAGE_W - w) / 2),
        y: 200,
        w: Math.round(w),
        h: Math.round(h),
        frame: 'paper',
      });
      page.elements.push(img);
      st.selectedId = img.id;
      markDirty();
      renderSpread();
      return;
    }
    if (item.kind === 'font') {
      if (applyFontToSelected(item.value)) {
        toast(`已换成「${item.name}」字迹`, { duration: 2000 });
        return;
      }
      finishEditing();
      const page = currentPage();
      const el = makeText({
        x: 170,
        y: 280,
        w: 300,
        text: '',
        font: item.value,
        size: 26,
        color: contrastInk(page.paper.color),
      });
      pushHistory();
      page.elements.push(el);
      st.selectedId = el.id;
      markDirty();
      renderSpread();
      requestAnimationFrame(() => startEditingText(el.id, { push: false }));
    }
  }

  function deleteSelected() {
    const ctx = findContext(st.selectedId);
    if (!ctx) return;
    finishEditing();
    pushHistory();
    ctx.page.elements.splice(ctx.index, 1);
    st.selectedId = null;
    markDirty();
    renderSpread();
    refs.inspector.classList.remove('is-visible');
  }

  function duplicateSelected() {
    const ctx = findContext(st.selectedId);
    if (!ctx) return;
    finishEditing();
    pushHistory();
    const clone = JSON.parse(JSON.stringify(ctx.el));
    clone.id = uid('el');
    clone.x = clamp(clone.x + 18, 0, PAGE_W - 40);
    clone.y = clamp(clone.y + 18, 0, PAGE_H - 40);
    ctx.page.elements.splice(ctx.index + 1, 0, clone);
    st.selectedId = clone.id;
    markDirty();
    renderSpread();
  }

  function changeLayer(dir) {
    const ctx = findContext(st.selectedId);
    if (!ctx) return;
    finishEditing();
    const target = ctx.index + dir;
    if (target < 0 || target >= ctx.page.elements.length) return;
    pushHistory();
    const arr = ctx.page.elements;
    [arr[ctx.index], arr[target]] = [arr[target], arr[ctx.index]];
    markDirty();
    renderSpread();
  }

  function nudge(dx, dy) {
    const ctx = findContext(st.selectedId);
    if (!ctx) return;
    const now = Date.now();
    if (now - st.lastNudge > 650) pushHistory();
    st.lastNudge = now;
    ctx.el.x = clamp(ctx.el.x + dx, -ctx.el.w * 0.85, PAGE_W - 20);
    ctx.el.y = clamp(ctx.el.y + dy, -20, PAGE_H - 20);
    const node = nodeFor(ctx.el.id);
    if (node) {
      node.style.left = `${ctx.el.x}px`;
      node.style.top = `${ctx.el.y}px`;
    }
    markDirty();
  }

  function applyTextStyle(patch) {
    const ctx = findContext(st.selectedId);
    if (!ctx || ctx.el.type !== 'text') return;
    pushGrouped('text-style');
    Object.assign(ctx.el, patch);
    const node = nodeFor(ctx.el.id);
    const inner = node?.querySelector('.el-text');
    if (inner) styleTextNode(inner, ctx.el);
    syncInspector();
    markDirty();
  }

  function setActivePage(index, { render = false } = {}) {
    const next = clamp(index, 0, nb.pages.length - 1);
    if (next === activePage && !render) {
      syncChrome();
      return;
    }
    activePage = next;
    if (!isSingle()) spread = Math.floor(next / 2);
    if (render) renderSpread();
    else {
      refs.book.querySelectorAll('.page-sheet[data-page-index]').forEach((s) => {
        s.classList.toggle('is-active', Number(s.dataset.pageIndex) === activePage);
      });
      syncChrome();
      syncPagePanel();
    }
    nb.view = { spread, activePage };
    saveView();
  }

  /* Strip curl adapted from MengTo/sketchbook (MIT), geometry from reallycsc/godot-sketchbook (MIT). */
  /* ---------- Curl textures ---------- */
  function invalidateSpreadTextures() {
    textureEpoch += 1;
    spreadTextures.clear();
    spreadPageSets.clear();
    texturePending.clear();
    textureQueue = [];
    window.clearTimeout(textureWarmTimer);
    window.clearTimeout(texturePumpTimer);
    textureWarmTimer = 0;
    texturePumpTimer = 0;
  }

  function cancelTextureWarmup() {
    textureQueue = [];
    window.clearTimeout(textureWarmTimer);
    window.clearTimeout(texturePumpTimer);
    textureWarmTimer = 0;
    texturePumpTimer = 0;
  }

  function scheduleSpreadTextureWarm(delay) {
    if (disposed || isSingle() || st.editMode) return;
    window.clearTimeout(textureWarmTimer);
    const epoch = textureEpoch;
    const wait = delay ?? (editor.classList.contains('is-entering') ? 900 : 450);
    textureWarmTimer = window.setTimeout(() => {
      textureWarmTimer = 0;
      if (disposed || epoch !== textureEpoch || isSingle() || st.editMode) return;
      const wanted = [spread, spread + 1, spread - 1]
        .filter((s, i, arr) => s >= 0 && s <= maxSpreadFor(nb.pages.length) && arr.indexOf(s) === i);
      textureQueue = wanted.filter((s) => !spreadTextures.has(s));
      pumpTextureQueue();
    }, wait);
  }

  function ensureSpreadTexture(index) {
    if (disposed || index < 0 || index > maxSpreadFor(nb.pages.length)) return Promise.resolve(null);
    if (spreadTextures.has(index) && spreadPageSets.has(index)) {
      return Promise.resolve({ url: spreadTextures.get(index), pages: spreadPageSets.get(index) });
    }
    if (texturePending.has(index)) return texturePending.get(index);
    const epoch = textureEpoch;
    const task = (async () => {
      const renderPage = (pageIndex) => pageSlot(pageIndex, { interactive: true, withSelection: true });
      let result;
      try {
        result = await captureSpreadTexture({
          renderPage,
          leftIndex: index * 2,
          rightIndex: index * 2 + 1,
          scale: 0.75,
          capturePages: true,
        });
      } catch (err) {
        console.warn('[curl] texture retry at lower scale', err);
        result = await captureSpreadTexture({
          renderPage,
          leftIndex: index * 2,
          rightIndex: index * 2 + 1,
          scale: 0.55,
          capturePages: true,
        });
      }
      if (epoch !== textureEpoch || disposed) return null;
      const img = new Image();
      img.src = result.url;
      await img.decode?.().catch(() => {});
      spreadTextures.set(index, result.url);
      spreadPageSets.set(index, result.pages);
      return result;
    })();
    texturePending.set(index, task);
    task.catch(() => {}).finally(() => {
      if (texturePending.get(index) === task) texturePending.delete(index);
    });
    return task;
  }

  async function pumpTextureQueue() {
    if (textureBusy || disposed || isSingle() || st.editMode) return;
    const next = textureQueue.shift();
    if (next == null) return;
    if (st.flipping) {
      textureQueue.unshift(next);
      window.clearTimeout(texturePumpTimer);
      texturePumpTimer = window.setTimeout(pumpTextureQueue, 700);
      return;
    }
    if (spreadTextures.has(next)) {
      pumpTextureQueue();
      return;
    }
    textureBusy = true;
    try {
      await ensureSpreadTexture(next);
    } catch (err) {
      console.warn('[curl] texture capture failed', err);
    } finally {
      textureBusy = false;
      if (textureQueue.length && !disposed) {
        window.clearTimeout(texturePumpTimer);
        texturePumpTimer = window.setTimeout(pumpTextureQueue, 160);
      }
    }
  }

  function canUseCurl(dir) {
    if (isSingle() || prefersReducedMotion()) return false;
    const target = spread + dir;
    if (target < 0 || target > maxSpreadFor(nb.pages.length)) return false;
    return spreadTextures.has(spread) && spreadTextures.has(target);
  }

  async function startCurlFlip(dir) {
    const from = spread;
    const to = spread + dir;
    const fromUrl = spreadTextures.get(from);
    const toUrl = spreadTextures.get(to);
    if (!fromUrl || !toUrl) return false;
    finishEditing();
    deselect();
    closeExportMenu();
    st.flipping = true;

    const { stage, setProgress } = createStripCurl({
      fromUrl,
      toUrl,
      width: SPREAD_W,
      height: PAGE_H,
      dir,
      n: STRIP_N,
    });
    refs.book.appendChild(stage);
    refs.book.classList.add('is-curl-active');
    const turn = { t: 0, v: 0, raf: 0, token: Symbol('curl') };
    curlTurn = turn;

    try {
      await new Promise((resolve) => {
        const target = 1;
        const k = 42;
        const c = 13.2;
        let last = performance.now();
        const step = (now) => {
          if (disposed || curlTurn !== turn) {
            resolve();
            return;
          }
          const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
          last = now;
          const x = turn.t - target;
          turn.v += (-k * x - c * turn.v) * dt;
          turn.t += turn.v * dt;
          if (Math.abs(turn.t - target) < 0.004 && Math.abs(turn.v) < 0.04) {
            setProgress(target);
            resolve();
            return;
          }
          setProgress(clamp(turn.t, 0, 1));
          turn.raf = requestAnimationFrame(step);
        };
        turn.raf = requestAnimationFrame(step);
      });

      if (disposed) return true;
      const nextActive = clamp(dir > 0 ? to * 2 : to * 2 + 1, 0, nb.pages.length - 1);
      const cached = st.editMode ? null : spreadPageSets.get(to);
      spread = to;
      activePage = nextActive;
      if (cached?.length === 2) {
        const [leftSheet, rightSheet] = cached;
        leftSheet.classList.toggle('is-active', nextActive === to * 2);
        rightSheet.classList.toggle('is-active', nextActive === to * 2 + 1);
        refs.sideLeft.replaceChildren(leftSheet);
        refs.sideRight.replaceChildren(rightSheet);
        refs.single.replaceChildren();
        syncChrome();
        syncPagePanel();
        syncInspector();
        nb.view = { spread, activePage };
        pagesFromCache = true;
      } else {
        renderSpread();
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!disposed) {
        stage.remove();
        saveView();
        scheduleSpreadTextureWarm(450);
      }
      return true;
    } finally {
      window.cancelAnimationFrame(turn.raf);
      if (curlTurn === turn) curlTurn = null;
      if (stage.isConnected) stage.remove();
      refs.book.classList.remove('is-curl-active');
      st.flipping = false;
    }
  }

/* ---------- Flip ---------- */
  async function flipPage(dir) {
    if (st.flipping || st.busy || st.dragGhostActive || preparingCurl || !dir) return;
    if (isSingle()) {
      await flipSingle(dir);
      return;
    }
    const target = spread + dir;
    if (target < 0 || target > maxSpreadFor(nb.pages.length)) return;
    const reduced = prefersReducedMotion();
    if (!reduced) {
      if (!canUseCurl(dir)) {
        preparingCurl = true;
        editor.classList.add('is-curl-preparing');
        refs.book.setAttribute('aria-busy', 'true');
        finishEditing();
        deselect();
        try {
          await ensureSpreadTexture(spread);
          await ensureSpreadTexture(target);
        } catch (err) {
          console.warn('[curl] texture prepare failed', err);
        } finally {
          preparingCurl = false;
          editor.classList.remove('is-curl-preparing');
          refs.book.removeAttribute('aria-busy');
        }
      }
      if (canUseCurl(dir)) {
        await startCurlFlip(dir);
        return;
      }
    }
    finishEditing();
    deselect();
    closeExportMenu();
    st.flipping = true;
    refs.book.classList.add('is-flipping');

    const s = spread;
    let animated = false;

    try {
      if (!reduced) {
        animated = true;
        if (dir > 0) {
          const underR = s * 2 + 3;
          const turning = refs.sideRight.querySelector('.page-sheet');
          refs.sideRight.replaceChildren(pageSlot(underR, { interactive: true }));
          refs.leafFront.replaceChildren(turning || pageSlot(s * 2 + 1, { interactive: false }));
          refs.leafBack.replaceChildren(pageSlot(s * 2 + 2, { interactive: true }));
          refs.leaf.className = 'flip-leaf is-next';
        } else {
          const newLeft = s * 2 - 2;
          const turning = refs.sideLeft.querySelector('.page-sheet');
          refs.sideLeft.replaceChildren(pageSlot(newLeft, { interactive: true }));
          refs.leafFront.replaceChildren(turning || pageSlot(s * 2, { interactive: false }));
          refs.leafBack.replaceChildren(pageSlot(s * 2 - 1, { interactive: true }));
          refs.leaf.className = 'flip-leaf is-prev';
        }
        void refs.leaf.offsetWidth;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const sign = dir > 0 ? -1 : 1;
        const shades = refs.leaf.querySelectorAll('.leaf-shade');
        gsap.set(refs.leaf, { force3D: true });
        const tl = gsap.timeline();
        tl.to(refs.leaf, { rotationY: sign * 30, z: 14, rotationZ: sign * 0.45, duration: 0.28, ease: 'power2.out' })
          .to(refs.leaf, { rotationY: sign * 152, z: 18, rotationZ: sign * -0.35, duration: 0.56, ease: 'power2.inOut' })
          .to(refs.leaf, { rotationY: sign * 180, z: 0, rotationZ: 0, duration: 0.36, ease: 'power2.out' });
        tl.fromTo(shades, { opacity: 0.55 }, { opacity: 0.8, duration: 0.45, ease: 'power1.in' }, 0)
          .to(shades, { opacity: 0.22, duration: 0.7, ease: 'power2.out' }, 0.5);
        await new Promise((resolve) => {
          const timer = window.setTimeout(resolve, 1600);
          tl.eventCallback('onComplete', () => {
            window.clearTimeout(timer);
            resolve();
          });
        });
      }

      const nextActive = clamp(dir > 0 ? target * 2 : target * 2 + 1, 0, nb.pages.length - 1);
      const leftSheet = animated
        ? (dir > 0 ? refs.leafBack.querySelector('.page-sheet') : refs.sideLeft.querySelector('.page-sheet'))
        : null;
      const rightSheet = animated
        ? (dir > 0 ? refs.sideRight.querySelector('.page-sheet') : refs.leafBack.querySelector('.page-sheet'))
        : null;

      gsap.killTweensOf(refs.leaf);
      gsap.set(refs.leaf, { clearProps: 'transform' });
      refs.leaf.className = 'flip-leaf';
      refs.leafFront.replaceChildren();
      refs.leafBack.replaceChildren();
      spread = target;
      activePage = nextActive;

      if (leftSheet && rightSheet) {
        const leftIdx = target * 2;
        const rightIdx = leftIdx + 1;
        leftSheet.classList.toggle('is-active', nextActive === leftIdx);
        rightSheet.classList.toggle('is-active', nextActive === rightIdx);
        refs.sideLeft.replaceChildren(leftSheet);
        refs.sideRight.replaceChildren(rightSheet);
        syncChrome();
        syncPagePanel();
        syncInspector();
        nb.view = { spread, activePage };
        saveView();
      } else {
        renderSpread();
        saveView();
      }
    } finally {
      st.flipping = false;
      refs.book.classList.remove('is-flipping');
    }
  }

  async function flipSingle(dir) {
    const target = activePage + dir;
    if (target < 0 || target >= nb.pages.length) return;
    finishEditing();
    deselect();
    st.flipping = true;
    const reduced = prefersReducedMotion();
    const current = refs.single.querySelector('.page-sheet');
    try {
      if (!reduced && current) {
        const forward = dir > 0;
        const sign = forward ? -1 : 1;
        const under = pageSlot(target, { interactive: true });
        under.classList.add('is-under');
        const cast = document.createElement('span');
        cast.className = 'single-cast-shadow';
        cast.setAttribute('aria-hidden', 'true');
        const leaf = document.createElement('div');
        leaf.className = `single-leaf ${forward ? 'is-next' : 'is-prev'}`;
        const shade = document.createElement('span');
        shade.className = 'single-leaf-shade';
        shade.setAttribute('aria-hidden', 'true');

        leaf.append(current, shade);
        refs.single.prepend(cast, under);
        refs.single.appendChild(leaf);
        editor.classList.add('is-single-turning');

        gsap.set(leaf, {
          transformOrigin: forward ? 'left center' : 'right center',
          transformPerspective: 1900,
          rotationY: 0,
          rotationZ: 0,
          z: 0,
          force3D: true,
        });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

        const tl = gsap.timeline();
        tl.to(leaf, { rotationY: sign * 14, z: 26, rotationZ: sign * 0.4, duration: 0.22, ease: 'power2.out' })
          .to(leaf, { rotationY: sign * 96, z: 8, rotationZ: sign * -0.3, duration: 0.62, ease: 'power2.inOut' })
          .to(leaf, { rotationY: sign * 100, z: 0, rotationZ: 0, duration: 0.06, ease: 'power1.in' });
        tl.to(shade, { opacity: 0.5, duration: 0.5, ease: 'power1.in' }, 0.06)
          .to(shade, { opacity: 0.72, duration: 0.3, ease: 'power1.out' }, 0.58);
        tl.to(cast, { opacity: 0.5, duration: 0.4, ease: 'power1.out' }, 0.04)
          .to(cast, { opacity: 0, duration: 0.4, ease: 'power1.out' }, 0.55);
        await new Promise((resolve) => {
          const timer = window.setTimeout(resolve, 1300);
          tl.eventCallback('onComplete', () => {
            window.clearTimeout(timer);
            resolve();
          });
        });
        gsap.killTweensOf(leaf);

        const sheet = refs.single.querySelector('.page-sheet.is-under');
        activePage = target;
        spread = Math.floor(target / 2);
        if (sheet) {
          refs.single.replaceChildren(sheet);
          sheet.classList.remove('is-under');
          sheet.classList.add('is-active');
          editor.classList.remove('is-single-turning');
          syncChrome();
          syncPagePanel();
          syncInspector();
          nb.view = { spread, activePage };
          saveView();
        } else {
          editor.classList.remove('is-single-turning');
          renderSpread();
          saveView();
        }
      } else {
        activePage = target;
        spread = Math.floor(target / 2);
        renderSpread();
        saveView();
      }
    } finally {
      editor.classList.remove('is-single-turning');
      st.flipping = false;
    }
  }

  /* ---------- Page mutations ---------- */
  function appendPages(count = 1, { navigate = true } = {}) {
    finishEditing();
    const paper = { ...currentPage().paper };
    pushHistory();
    for (let i = 0; i < count; i += 1) nb.pages.push(createPage(paper));
    markDirty();
    if (navigate) {
      activePage = nb.pages.length - 1;
      spread = Math.floor(activePage / 2);
    }
    renderSpread();
    saveView();
  }

  async function setTotalPages(total) {
    const target = clamp(Math.round(Number(total) || nb.pages.length), 2, 120);
    if (target === nb.pages.length) {
      syncPagePanel();
      return;
    }
    if (target < nb.pages.length) {
      const removed = nb.pages.slice(target);
      if (removed.some(pageHasContent)) {
        const ok = await confirmDialog({
          title: `把整本减到 ${target} 页？`,
          message: '被裁去的纸页上写有内容，它们会从这本手帐里消失。',
          detail: '之后仍可以用撤销找回，但记得先备份真正重要的页面。',
          confirmLabel: '裁去纸页',
          iconName: 'trash',
        });
        if (!ok) {
          syncPagePanel();
          return;
        }
      }
      pushHistory();
      nb.pages = nb.pages.slice(0, target);
    } else {
      finishEditing();
      pushHistory();
      const paper = { ...currentPage().paper };
      while (nb.pages.length < target) nb.pages.push(createPage(paper));
    }
    activePage = clamp(activePage, 0, nb.pages.length - 1);
    spread = clamp(spread, 0, maxSpreadFor(nb.pages.length));
    if (!isSingle() && spread * 2 !== activePage && spread * 2 + 1 !== activePage) {
      spread = Math.floor(activePage / 2);
    }
    markDirty();
    renderSpread();
    saveView();
  }

  function duplicatePage() {
    finishEditing();
    const page = currentPage();
    const clone = {
      id: uid('page'),
      paper: { ...page.paper },
      elements: page.elements.map((el) => ({ ...JSON.parse(JSON.stringify(el)), id: uid('el') })),
    };
    pushHistory();
    nb.pages.splice(activePage + 1, 0, clone);
    activePage += 1;
    spread = Math.floor(activePage / 2);
    markDirty();
    renderSpread();
    saveView();
    toast('已复制这一页', { duration: 2000 });
  }

  async function deleteCurrentPage() {
    if (nb.pages.length <= 2) {
      toast('至少保留两页纸');
      return;
    }
    if (st.busy) return;
    finishEditing();
    deselect();
    const pageIndex = activePage;
    const pageNumber = pageIndex + 1;
    const ok = await confirmDialog({
      title: `删除第 ${pageNumber} 页？`,
      message: '这一页上的文字、贴纸和图片会一起移除。',
      detail: '删除后可以从提示里撤销。',
      confirmLabel: '删除纸页',
      cancelLabel: '先留着',
      iconName: 'trash',
    });
    if (!ok) return;
    pushHistory();
    nb.pages.splice(pageIndex, 1);
    activePage = clamp(activePage, 0, nb.pages.length - 1);
    spread = clamp(spread, 0, maxSpreadFor(nb.pages.length));
    if (!isSingle() && spread * 2 !== activePage && spread * 2 + 1 !== activePage) {
      spread = Math.floor(activePage / 2);
    }
    markDirty();
    renderSpread();
    saveView();
    toast(`第 ${pageNumber} 页已删除`, {
      actionLabel: '撤销',
      onAction: () => undo(),
    });
  }

  async function applyPaper(patch, { all = false, groupKey = null } = {}) {
    finishEditing();
    if (groupKey) pushGrouped(groupKey, 1600);
    else pushHistory();
    if (all) {
      const paper = { ...currentPage().paper, ...patch };
      nb.pages.forEach((p) => { p.paper = { ...paper }; });
    } else {
      currentPage().paper = { ...currentPage().paper, ...patch };
    }
    markDirty();
    renderSpread();
    syncPagePanel();
    if (all) toast('已将这张纸的模样铺到全部纸页', { duration: 2200 });
  }

  /* ---------- Mouse interactions ---------- */
  function pagePoint(e, sheet) {
    const rect = sheet.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (PAGE_W / rect.width),
      y: (e.clientY - rect.top) * (PAGE_H / rect.height),
    };
  }

  function installWindowGesture(onMove, onEnd) {
    const move = (ev) => onMove(ev);
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      onEnd(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', up, { once: true });
  }

  function commitInk(session, pageIndex) {
    const page = nb.pages[pageIndex];
    if (!page || !session.points.length) return;
    const width = session.width;
    const variable = Boolean(session.variable && session.widths?.length);
    const maxWidth = variable ? Math.max(...session.widths) : width;
    const isDot = session.points.length < 4 || session.moved < 1.2;
    let x;
    let y;
    let w;
    let h;
    let rel;
    let widths;
    if (isDot) {
      const dotSize = Math.max(5, Math.round(maxWidth + 3));
      x = Math.round(session.startX - dotSize / 2);
      y = Math.round(session.startY - dotSize / 2);
      w = dotSize;
      h = dotSize;
      rel = variable ? [w / 2, h / 2] : [w / 2, h / 2, w / 2 + 0.1, h / 2];
      if (variable) widths = [Number((session.widths[session.widths.length - 1] || maxWidth).toFixed(2))];
    } else {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < session.points.length; i += 2) {
        const px = session.points[i];
        const py = session.points[i + 1];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      const pad = maxWidth / 2 + 2;
      x = Math.floor(minX - pad);
      y = Math.floor(minY - pad);
      w = Math.max(3, Math.ceil(maxX - minX + pad * 2));
      h = Math.max(3, Math.ceil(maxY - minY + pad * 2));
      rel = [];
      for (let i = 0; i < session.points.length; i += 2) {
        rel.push(Math.round((session.points[i] - x) * 10) / 10);
        rel.push(Math.round((session.points[i + 1] - y) * 10) / 10);
      }
      if (variable) widths = session.widths.map((value) => Number(value.toFixed(2)));
    }
    const ink = makeInk({
      x,
      y,
      w,
      h,
      points: rel,
      color: session.color,
      width,
      ...(variable ? { widths } : {}),
    });
    pushHistory();
    page.elements.push(ink);
    markDirty();
    const sheet = refs.book.querySelector(`.page-sheet[data-page-index="${pageIndex}"]`);
    const content = sheet?.querySelector('.page-content');
    if (content) content.appendChild(elementNode(ink, page.elements.length - 1));
  }

  function startInk(e, sheet) {
    if (st.inkDrawing) return;
    if (st.noteMode && st.toolsOpen) {
      st.toolsOpen = false;
      syncEditTools();
    }
    const pageIndex = Number(sheet.dataset.pageIndex);
    const page = nb.pages[pageIndex];
    if (!Number.isFinite(pageIndex) || !page) return;
    finishEditing();
    deselect();
    const variable = e.pointerType === 'pen' && st.pressureEnabled;
    const readPressure = (ev) => {
      if (!variable) return 0;
      const value = Number(ev.pressure);
      return Number.isFinite(value) && value > 0 ? Math.max(0, Math.min(1, value)) : 0.5;
    };
    const start = pagePoint(e, sheet);
    const startPressure = readPressure(e);
    const startWidth = variable ? pressureWidth(st.inkWidth, startPressure) : st.inkWidth;

    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ink-live');
    svg.setAttribute('viewBox', `0 0 ${PAGE_W} ${PAGE_H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const path = document.createElementNS(NS, 'path');
    let startCap = null;
    let endCap = null;
    if (variable) {
      path.setAttribute('fill', st.inkColor);
      path.setAttribute('fill-rule', 'nonzero');
      path.setAttribute('stroke', 'none');
      startCap = document.createElementNS(NS, 'circle');
      endCap = document.createElementNS(NS, 'circle');
      startCap.setAttribute('fill', st.inkColor);
      endCap.setAttribute('fill', st.inkColor);
      svg.append(path, startCap, endCap);
    } else {
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', st.inkColor);
      path.setAttribute('stroke-width', String(st.inkWidth));
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
    }
    sheet.appendChild(svg);

    const session = {
      sheet,
      svg,
      path,
      startCap,
      endCap,
      points: [start.x, start.y],
      startX: start.x,
      startY: start.y,
      color: st.inkColor,
      width: st.inkWidth,
      widths: variable ? [startWidth] : null,
      pressures: variable ? [startPressure] : null,
      variable,
      pointerType: e.pointerType,
      pointerId: e.pointerId,
      moved: 0,
    };
    inkSession = session;
    st.inkDrawing = true;
    let last = start;
    try { sheet.setPointerCapture(e.pointerId); } catch {}

    function updateLive() {
      if (session.variable) {
        session.path.setAttribute('d', inkRibbonPath(session.points, session.widths));
        const n = session.points.length / 2;
        const startRadius = Math.max(0.5, (session.widths[0] || session.width) / 2);
        const endRadius = Math.max(0.5, (session.widths[session.widths.length - 1] || session.width) / 2);
        session.startCap.setAttribute('cx', String(session.points[0]));
        session.startCap.setAttribute('cy', String(session.points[1]));
        session.startCap.setAttribute('r', String(startRadius));
        session.endCap.setAttribute('cx', String(session.points[(n - 1) * 2]));
        session.endCap.setAttribute('cy', String(session.points[(n - 1) * 2 + 1]));
        session.endCap.setAttribute('r', String(endRadius));
      } else {
        session.path.setAttribute('d', inkPathD(session.points));
      }
    }

    function addPoint(point, rawPressure) {
      const dx = point.x - last.x;
      const dy = point.y - last.y;
      const step = Math.hypot(dx, dy);
      if (step < 1.1) return;
      session.points.push(point.x, point.y);
      if (session.variable) {
        const prev = session.pressures[session.pressures.length - 1] ?? rawPressure;
        const smooth = prev * 0.56 + rawPressure * 0.44;
        session.pressures.push(smooth);
        session.widths.push(pressureWidth(session.width, smooth));
      }
      session.moved += step;
      last = point;
      if (session.points.length > 4000) {
        session.points.splice(2, 2);
        if (session.variable) {
          session.widths.shift();
          session.pressures.shift();
        }
      }
      updateLive();
    }

    function onMove(ev) {
      if (ev.pointerId !== session.pointerId || !inkSession) return;
      if (ev.cancelable) ev.preventDefault();
      const events = session.variable && typeof ev.getCoalescedEvents === 'function'
        ? (ev.getCoalescedEvents() || [ev])
        : [ev];
      events.forEach((sample) => {
        if (sample.pointerId !== session.pointerId) return;
        addPoint(pagePoint(sample, sheet), readPressure(sample));
      });
    }

    function teardown() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      try { sheet.releasePointerCapture(session.pointerId); } catch {}
      svg.remove();
      st.inkDrawing = false;
      if (inkSession === session) inkSession = null;
    }

    function onUp(ev) {
      if (ev.pointerId !== session.pointerId) return;
      teardown();
      commitInk(session, pageIndex);
    }

    function onCancel(ev) {
      if (ev.pointerId !== session.pointerId) return;
      teardown();
    }

    session.teardown = teardown;
    updateLive();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function trackPenPointer(e) {
    if (e.pointerType !== 'pen') return;
    st.penSeenAt = performance.now();
    if (e.type === 'pointerdown') {
      st.penDown = true;
      if (st.inkDrawing && inkSession?.teardown && inkSession.pointerType !== 'pen') {
        inkSession.teardown();
      }
    }
    if (e.type === 'pointerup' || e.type === 'pointercancel') st.penDown = false;
  }

  function eraseInkAt(e, sheet) {
    const node = e.target.closest('.page-el--ink');
    if (!node) return;
    const id = node.dataset.elId;
    const ctx = findContext(id);
    if (!ctx) return;
    e.preventDefault();
    pushHistory();
    if (st.selectedId === id) deselect();
    ctx.page.elements.splice(ctx.index, 1);
    markDirty();
    renderSpread();
  }

  function onBookPointerDown(e) {
    if (st.flipping || st.busy || st.dragGhostActive || st.inkDrawing) return;
    if (!st.editMode) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'touch' && (st.penDown || performance.now() - st.penSeenAt < 750)) return;
    if (e.pointerType === 'pen') {
      st.penDown = true;
      st.penSeenAt = performance.now();
    }
    const sheet = e.target.closest('.page-sheet');
    if (!sheet || sheet.classList.contains('is-blank')) {
      return;
    }
    const pageIndex = Number(sheet.dataset.pageIndex);
    if (Number.isFinite(pageIndex)) {
      if (pageIndex !== activePage) setActivePage(pageIndex);
    }

    if (st.tool === 'pen' || st.tool === 'eraser') {
      e.preventDefault();
      if (st.tool === 'eraser') eraseInkAt(e, sheet);
      else startInk(e, sheet);
      return;
    }

    const elNode = e.target.closest('.page-el');
    if (!elNode) {
      finishEditing();
      deselect();
      return;
    }

    const id = elNode.dataset.elId;
    const ctx = findContext(id);
    if (!ctx) return;
    if (st.editingId === id) return;

    finishEditing();
    selectElement(id);

    const handle = e.target.closest('[data-handle]');
    if (handle?.dataset.handle === 'rotate') {
      startRotate(e, ctx);
      return;
    }
    if (handle?.dataset.handle === 'resize') {
      startResize(e, ctx, sheet);
      return;
    }
    startDrag(e, ctx, sheet);
  }

  function pageDropTargetAt(clientX, clientY) {
    const sheets = [...refs.book.querySelectorAll('.page-sheet[data-page-index]')];
    let nearest = null;
    sheets.forEach((sheet) => {
      if (nearest?.inside) return;
      const rect = sheet.getBoundingClientRect();
      const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
      if (inside) {
        nearest = { sheet, distance: 0, inside: true };
        return;
      }
      const dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
      const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
      const distance = Math.hypot(dx, dy);
      if (!nearest || distance < nearest.distance) nearest = { sheet, distance, inside: false };
    });
    return nearest && (nearest.inside || nearest.distance <= 34) ? nearest.sheet : null;
  }

  function setDropTarget(sheet) {
    refs.book.querySelectorAll('.page-sheet.is-drop-target').forEach((node) => node.classList.remove('is-drop-target'));
    if (sheet) sheet.classList.add('is-drop-target');
  }

  function startDrag(e, ctx, sheet) {
    const node = nodeFor(ctx.el.id);
    if (!node) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const sourceIndex = ctx.pageIndex;
    const el = ctx.el;
    let gesture = null;
    let pushed = false;

    const cleanup = () => {
      gesture?.ghost?.remove();
      setDropTarget(null);
      editor.classList.remove('is-element-dragging');
      node.classList.remove('is-dragging-source');
      st.dragGhostActive = false;
      gesture = null;
    };

    installWindowGesture((ev) => {
      if (!gesture) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
        const pageRect = sheet.getBoundingClientRect();
        if (!pageRect.width || !pageRect.height) return;
        const scaleX = pageRect.width / PAGE_W;
        const scaleY = pageRect.height / PAGE_H;
        const h = Math.max(1, el.type === 'text' ? node.offsetHeight : el.h || 1);
        const ghostW = el.w * scaleX;
        const ghostH = h * scaleY;
        const centerX = pageRect.left + (el.x + el.w / 2) * scaleX;
        const centerY = pageRect.top + (el.y + h / 2) * scaleY;
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.style.left = `${centerX - ghostW / 2}px`;
        ghost.style.top = `${centerY - ghostH / 2}px`;
        ghost.style.width = `${ghostW}px`;
        ghost.style.height = `${ghostH}px`;
        ghost.style.transform = `rotate(${el.rot || 0}deg)`;
        const scaler = document.createElement('div');
        scaler.className = 'drag-ghost-scaler';
        scaler.style.width = `${el.w}px`;
        scaler.style.height = `${h}px`;
        scaler.style.transform = `scale(${scaleX}, ${scaleY})`;
        const clone = node.cloneNode(true);
        clone.querySelectorAll('.el-frame, .el-handle').forEach((child) => child.remove());
        clone.querySelectorAll('[contenteditable]').forEach((child) => child.removeAttribute('contenteditable'));
        clone.classList.remove('is-selected', 'is-editing', 'is-dragging');
        clone.classList.add('drag-ghost-el');
        scaler.appendChild(clone);
        ghost.appendChild(scaler);
        document.getElementById('overlay-root').appendChild(ghost);

        gesture = {
          ghost,
          ghostW,
          ghostH,
          h,
          grabX: ev.clientX - (centerX - ghostW / 2),
          grabY: ev.clientY - (centerY - ghostH / 2),
          targetIndex: null,
        };
        pushed = true;
        pushHistory();
        st.dragGhostActive = true;
        node.classList.add('is-dragging-source');
        editor.classList.add('is-element-dragging');
      }

      const left = ev.clientX - gesture.grabX;
      const top = ev.clientY - gesture.grabY;
      gesture.ghost.style.left = `${left}px`;
      gesture.ghost.style.top = `${top}px`;
      const target = pageDropTargetAt(left + gesture.ghostW / 2, top + gesture.ghostH / 2);
      gesture.targetIndex = target ? Number(target.dataset.pageIndex) : null;
      setDropTarget(target);
      ev.preventDefault();
    }, () => {
      if (!gesture) {
        cleanup();
        return;
      }
      const targetSheet = gesture.targetIndex == null
        ? null
        : refs.book.querySelector(`.page-sheet[data-page-index="${gesture.targetIndex}"]`);
      if (!targetSheet) {
        if (pushed) {
          history.pop();
          updateHistoryButtons();
        }
        cleanup();
        return;
      }

      const targetRect = targetSheet.getBoundingClientRect();
      const ghostLeft = parseFloat(gesture.ghost.style.left) || 0;
      const ghostTop = parseFloat(gesture.ghost.style.top) || 0;
      const pageX = ((ghostLeft + gesture.ghostW / 2 - targetRect.left) / targetRect.width) * PAGE_W;
      const pageY = ((ghostTop + gesture.ghostH / 2 - targetRect.top) / targetRect.height) * PAGE_H;
      const targetIndex = Number(targetSheet.dataset.pageIndex);
      const latest = findContext(el.id);
      if (!latest) {
        if (pushed) {
          history.pop();
          updateHistoryButtons();
        }
        cleanup();
        return;
      }

      latest.el.x = Math.round(clamp(pageX - el.w / 2, -el.w * 0.75, PAGE_W - el.w * 0.25));
      latest.el.y = Math.round(clamp(pageY - gesture.h / 2, -gesture.h * 0.5, PAGE_H - 20));

      if (targetIndex !== sourceIndex) {
        const moving = latest.page.elements.splice(latest.index, 1)[0];
        nb.pages[targetIndex].elements.push(moving);
      }

      activePage = targetIndex;
      if (!isSingle() && spread * 2 !== activePage && spread * 2 + 1 !== activePage) {
        spread = Math.floor(activePage / 2);
      }
      st.selectedId = el.id;
      markDirty();
      renderSpread();
      saveView();
      cleanup();
    });
  }

  function startResize(e, ctx, sheet) {
    const node = nodeFor(ctx.el.id);
    if (!node) return;
    const rect = sheet.getBoundingClientRect();
    const ratio = PAGE_W / rect.width;
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = ctx.el.w;
    const startH = ctx.el.h;
    const rotation = ((ctx.el.rot || 0) * Math.PI) / 180;
    const isText = ctx.el.type === 'text';
    const stickerDef = ctx.el.type === 'sticker' ? STICKER_MAP[ctx.el.stickerId] : null;
    const isTape = Boolean(stickerDef?.tape);
    const aspect = !isText && !isTape ? startH / startW : null;
    const minWidth = isTape
      ? Math.max(80, Math.round((stickerDef.srcW || stickerDef.w) / (stickerDef.srcH || stickerDef.h) * ctx.el.h * 0.18) + 24)
      : 44;
    let moved = false;
    pushHistory();
    installWindowGesture((ev) => {
      const dx = (ev.clientX - startX) * ratio;
      const dy = (ev.clientY - startY) * ratio;
      const localDx = dx * Math.cos(rotation) + dy * Math.sin(rotation);
      if (!moved && Math.abs(localDx) < 2) return;
      moved = true;
      const newW = clamp(startW + localDx, minWidth, 1600);
      ctx.el.w = Math.round(newW);
      node.style.width = `${ctx.el.w}px`;
      if (!isText && !isTape) {
        ctx.el.h = Math.round(newW * aspect);
        node.style.height = `${ctx.el.h}px`;
      }
    }, () => {
      if (moved) markDirty();
      else if (history.length) {
        history.pop();
        updateHistoryButtons();
      }
    });
  }

  function startRotate(e, ctx) {
    const node = nodeFor(ctx.el.id);
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
    const startRot = ctx.el.rot || 0;
    let moved = false;
    pushHistory();
    installWindowGesture((ev) => {
      const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let deg = startRot + ((angle - startAngle) * 180) / Math.PI;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      deg = Math.round(deg * 10) / 10;
      if (!moved && Math.abs(deg - startRot) < 0.5) return;
      moved = true;
      ctx.el.rot = deg;
      node.style.transform = `rotate(${deg}deg)`;
    }, () => {
      if (moved) markDirty();
      else if (history.length) {
        history.pop();
        updateHistoryButtons();
      }
    });
  }

  function onBookDblClick(e) {
    if (st.flipping || st.busy || !st.editMode || st.tool !== 'select') return;
    const elNode = e.target.closest('.page-el');
    if (elNode) {
      const ctx = findContext(elNode.dataset.elId);
      if (ctx?.el.type === 'text') {
        e.preventDefault();
        startEditingText(ctx.el.id, { push: false });
      }
      return;
    }
    const sheet = e.target.closest('.page-sheet');
    if (!sheet || sheet.classList.contains('is-blank')) return;
    const index = Number(sheet.dataset.pageIndex);
    if (!Number.isFinite(index)) return;
    if (index !== activePage) setActivePage(index);
    const point = pagePoint(e, sheet);
    addTextAt(point.x, point.y);
  }

  /* ---------- Fit & zoom ---------- */
  let fitRaf = 0;
  let viewAdjustTimer = 0;

  function bookSizeAt(scale) {
    return {
      w: (isSingle() ? PAGE_W : SPREAD_W) * scale,
      h: PAGE_H * scale,
    };
  }

  function panLimits(scale) {
    const size = bookSizeAt(scale);
    return {
      x: Math.max(0, (size.w - refs.viewport.clientWidth) / 2),
      y: Math.max(0, (size.h - refs.viewport.clientHeight) / 2),
    };
  }

  function clampPan(scale) {
    const limits = panLimits(scale);
    st.pan.x = clamp(st.pan.x, -limits.x, limits.x);
    st.pan.y = clamp(st.pan.y, -limits.y, limits.y);
  }

  function updateZoomPill() {
    if (!refs.zoomPill || !refs.zoomLabel) return;
    const active = Math.abs(st.zoom - 1) > 0.02;
    refs.zoomPill.classList.toggle('is-visible', active);
    refs.zoomLabel.textContent = `${Math.round(st.zoom * 100)}%`;
  }

  function applyViewTransform({ instant = false } = {}) {
    const scale = st.fitScale * st.zoom;
    if (instant) {
      refs.holder.classList.add('is-adjusting');
      window.clearTimeout(viewAdjustTimer);
      viewAdjustTimer = window.setTimeout(() => {
        if (!disposed) refs.holder.classList.remove('is-adjusting');
      }, 220);
    }
    refs.holder.style.transform = `translate(-50%, -50%) scale(${scale})`;
    refs.holder.style.left = `calc(50% + ${st.pan.x}px)`;
    refs.holder.style.top = `calc(50% + ${st.pan.y}px)`;
    editor.style.setProperty('--book-scale', scale.toFixed(4));
    updateZoomPill();
  }

  function resetZoom() {
    st.zoom = 1;
    st.pan = { x: 0, y: 0 };
    applyViewTransform({ instant: true });
  }

  function onBookWheel(e) {
    if (st.flipping || st.busy || st.dragGhostActive) return;

    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const viewportRect = refs.viewport.getBoundingClientRect();
      const cx = viewportRect.left + viewportRect.width / 2;
      const cy = viewportRect.top + viewportRect.height / 2;
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= 100;
      const nextZoom = clamp(st.zoom * Math.exp(-delta * 0.0016), 0.55, 2.6);
      if (Math.abs(nextZoom - st.zoom) < 0.001) return;
      const ratio = nextZoom / st.zoom;
      const px = e.clientX - cx;
      const py = e.clientY - cy;
      st.pan.x = px - ratio * (px - st.pan.x);
      st.pan.y = py - ratio * (py - st.pan.y);
      st.zoom = nextZoom;
      clampPan(st.fitScale * st.zoom);
      applyViewTransform({ instant: true });
      return;
    }

    if (st.zoom <= 1.001) return;
    const limits = panLimits(st.fitScale * st.zoom);
    if (limits.x <= 0 && limits.y <= 0) return;
    if (e.deltaX === 0 && e.deltaY === 0) return;
    e.preventDefault();
    let delta = e.deltaY;
    if (e.deltaMode === 1) delta *= 16;
    else if (e.deltaMode === 2) delta *= 100;
    if (e.shiftKey) {
      st.pan.x -= (e.deltaX || delta);
    } else {
      st.pan.x -= e.deltaX;
      st.pan.y -= delta;
    }
    clampPan(st.fitScale * st.zoom);
    applyViewTransform({ instant: true });
  }

  function fitBook() {
    fitRaf = 0;
    if (!refs.viewport) return;
    const single = isSingle();
    const note = st.noteMode;
    const width = single ? PAGE_W : SPREAD_W;
    const padX = note ? 0 : single ? 28 : 40;
    const padY = note ? 0 : single ? 24 : 64;
    const availableW = Math.max(120, refs.viewport.clientWidth - padX);
    const availableH = Math.max(120, refs.viewport.clientHeight - padY);
    const cap = note ? 3 : single ? 1.08 : 1.03;
    const next = clamp(Math.min(availableW / width, availableH / PAGE_H, cap), 0.2, note ? 3 : 1.1);
    st.fitScale = next;
    if (st.zoom <= 1.001) st.pan = { x: 0, y: 0 };
    clampPan(next * st.zoom);
    applyViewTransform();
  }

  function scheduleFit() {
    if (fitRaf) return;
    fitRaf = requestAnimationFrame(fitBook);
  }

  /* ---------- Export menu ---------- */
  function openExportMenu(open) {
    if (open) {
      const left = spread * 2;
      const right = left + 1;
      st.pngScope = isSingle()
        ? 'current'
        : activePage === right && right < nb.pages.length ? 'right' : 'left';
      syncExportMenu();
    }
    st.exportOpen = open;
    refs.exportMenu.classList.toggle('is-open', open);
    refs.exportToggle.setAttribute('aria-expanded', String(open));
  }
  function closeExportMenu() {
    openExportMenu(false);
  }

  async function handleExport(kind) {
    if (st.busy) return;
    finishEditing();
    const settings = getSettings();
    const renderPage = (index) => pageSlot(index, { interactive: false, withSelection: false });
    const pngTarget = kind === 'png' ? resolvePngExport() : null;
    if (kind === 'png' && !pngTarget.indices.length) {
      closeExportMenu();
      toast('当前没有可导出的纸页');
      return;
    }
    const pdfRange = kind === 'pdf' ? currentPdfRange() : null;
    closeExportMenu();
    st.busy = true;
    try {
      if (kind === 'png') {
        if (pngTarget.indices.length > 1) {
          await exportSpreadPng({
            notebook: nb,
            pageIndices: pngTarget.indices,
            renderPage,
            scale: settings.exportScale,
            includeSpine: st.pngSpine,
            binding: nb.binding,
            spineStyle: nb.spineStyle || 'classic',
            coverColor: nb.cover?.color,
          });
        } else {
          await exportPagePng({
            notebook: nb,
            pageIndex: pngTarget.indices[0],
            renderPage,
            scale: settings.exportScale,
          });
        }
      } else {
        await exportNotebookPdf({
          notebook: nb,
          renderPage,
          scale: settings.exportScale,
          from: pdfRange.from - 1,
          to: pdfRange.to - 1,
        });
      }
    } finally {
      st.busy = false;
    }
  }

  /* ---------- Binding layer ---------- */
  function buildBinding(animate = true) {
    const style = nb.spineStyle || 'classic';
    const hardware = style === 'classic' ? nb.binding : (style === 'stitch' ? 'stitch' : 'none');
    if (hardware === 'rings') {
      refs.binding.innerHTML = `<div class="binding-rings">${Array.from({ length: 8 }, (_, i) => `<span class="spine-ring" style="--i:${i}"></span>`).join('')}</div>`;
      if (refs.ringHoles) refs.ringHoles.innerHTML = Array.from({ length: 8 }, () => '<span class="ring-hole"></span>').join('');
    } else if (hardware === 'stitch') {
      refs.binding.innerHTML = `<div class="binding-stitch">${Array.from({ length: 8 }, (_, i) => `<span style="--i:${i}"></span>`).join('')}</div>`;
      if (refs.ringHoles) refs.ringHoles.innerHTML = '';
    } else {
      refs.binding.innerHTML = '<span class="binding-soft-seam" aria-hidden="true"></span>';
      if (refs.ringHoles) refs.ringHoles.innerHTML = '';
    }
    if (!animate) return;
    refs.book.classList.add('is-intro');
    window.setTimeout(() => {
      if (!disposed) refs.book.classList.remove('is-intro');
    }, 1800);
  }

  /* ---------- Drag & drop ---------- */
  const stage = editor.querySelector('.ed-stage');
  function onDragEnter(e) {
    if (!st.editMode) return;
    e.preventDefault();
    st.dropDepth += 1;
    if ([...e.dataTransfer?.types || []].includes('Files')) stage.classList.add('is-dragover');
  }
  function onDragOver(e) {
    if (!st.editMode) return;
    if ([...e.dataTransfer?.types || []].includes('Files')) e.preventDefault();
  }
  function onDragLeave() {
    st.dropDepth = Math.max(0, st.dropDepth - 1);
    if (!st.dropDepth) stage.classList.remove('is-dragover');
  }
  async function onDrop(e) {
    if (!st.editMode) return;
    e.preventDefault();
    st.dropDepth = 0;
    stage.classList.remove('is-dragover');
    const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) {
      toast('这里只接受图片文件');
      return;
    }
    const sheet = e.target.closest?.('.page-sheet');
    let pageIndex = activePage;
    let at = null;
    if (sheet && sheet.dataset.pageIndex != null) {
      pageIndex = Number(sheet.dataset.pageIndex);
      at = pagePoint(e, sheet);
    }
    await insertImages(files, { pageIndex, at });
  }

  /* ---------- Events ---------- */
  function onClick(e) {
    if (e.target.closest('[data-edit-mode]')) {
      setEditMode(true);
      return;
    }
    if (e.target.closest('[data-edit-done]')) {
      setEditMode(false);
      return;
    }
    if (e.target.closest('[data-edit-tools]')) {
      toggleEditTools();
      return;
    }
    if (e.target.closest('[data-note-mode]')) {
      setNoteMode(!st.noteMode);
      return;
    }
    if (e.target.closest('[data-autoplay]')) {
      toggleAutoPlay();
      return;
    }

    if (e.target.closest('[data-ed-back]')) {
      if (st.busy) return;
      flushAll();
      onBack?.();
      return;
    }

    if (e.target.closest('[data-zoom-reset]')) {
      resetZoom();
      return;
    }

    if (st.flipping) return;

    const flipBtn = e.target.closest('[data-flip]');
    if (flipBtn) {
      flipPage(Number(flipBtn.dataset.flip));
      return;
    }

    if (e.target.closest('[data-add-page]')) {
      if (!st.editMode) return;
      appendPages(1);
      return;
    }

    if (e.target.closest('[data-panel-toggle]')) {
      openPanel(!st.panelOpen);
      return;
    }
    if (e.target.closest('[data-panel-close]')) {
      openPanel(false);
      return;
    }

    if (e.target.closest('[data-undo]')) {
      undo();
      return;
    }
    if (e.target.closest('[data-redo]')) {
      redo();
      return;
    }

    const penColor = e.target.closest('[data-pen-color]');
    if (penColor) {
      st.inkColor = penColor.dataset.penColor;
      syncInkPanel();
      return;
    }
    const penWidth = e.target.closest('[data-pen-width]');
    if (penWidth) {
      st.inkWidth = Number(penWidth.dataset.penWidth) || 3;
      syncInkPanel();
      return;
    }
    if (e.target.closest('[data-pen-pressure]')) {
      st.pressureEnabled = !st.pressureEnabled;
      syncInkPanel();
      return;
    }
    if (e.target.closest('[data-pen-eraser]')) {
      setTool(st.tool === 'eraser' ? 'pen' : 'eraser');
      return;
    }

    const tool = e.target.closest('[data-tool]');
    if (tool) {
      const t = tool.dataset.tool;
      if (t === 'pen') {
        setTool(st.tool === 'pen' ? 'select' : 'pen');
        return;
      }
      if (t === 'select') {
        setTool('select');
        deselect();
        return;
      }
      setTool('select');
      if (t === 'text') {
        addTextCenter();
      } else if (t === 'image') {
        pickFile('image/*', true).then((files) => insertImages(files));
      } else if (t === 'sticker') {
        window.dispatchEvent(new CustomEvent('jacaranda:open-sidebar', { detail: { tab: 'assets' } }));
      }
      return;
    }

    const ppType = e.target.closest('[data-pp-type]');
    if (ppType) { applyPaper({ type: ppType.dataset.ppType }); return; }
    const ppColor = e.target.closest('[data-pp-color]');
    if (ppColor) { applyPaper({ color: ppColor.dataset.ppColor }); return; }
    if (e.target.closest('[data-pp-margin]')) {
      applyPaper({ margin: !currentPage().paper.margin });
      return;
    }
    if (e.target.closest('[data-pp-apply]')) {
      applyPaper({}, { all: true });
      return;
    }
    const totalStep = e.target.closest('[data-pp-total-step]');
    if (totalStep) {
      setTotalPages(nb.pages.length + Number(totalStep.dataset.ppTotalStep));
      return;
    }
    if (e.target.closest('[data-pp-duplicate]')) {
      duplicatePage();
      return;
    }
    if (e.target.closest('[data-pp-delete]')) {
      deleteCurrentPage();
      return;
    }

    const spineBtn = e.target.closest('[data-spine-style]');
    if (spineBtn) {
      const next = spineBtn.dataset.spineStyle;
      if (SPINE_STYLES.some((style) => style.id === next) && next !== nb.spineStyle) {
        nb.spineStyle = next;
        refs.book.dataset.spine = next;
        buildBinding(false);
        markDirty();
        debouncedSave.flush();
        syncPagePanel();
      }
      return;
    }

    const pngScopeBtn = e.target.closest('[data-png-scope]');
    if (pngScopeBtn) {
      st.pngScope = pngScopeBtn.dataset.pngScope || 'left';
      syncExportMenu();
      return;
    }

    if (e.target.closest('[data-export-toggle]')) {
      openExportMenu(!st.exportOpen);
      return;
    }
    const exportBtn = e.target.closest('[data-export]');
    if (exportBtn) {
      handleExport(exportBtn.dataset.export);
      return;
    }

    const layerBtn = e.target.closest('[data-ins-layer]');
    if (layerBtn) { changeLayer(layerBtn.dataset.insLayer === 'up' ? 1 : -1); return; }
    if (e.target.closest('[data-ins-duplicate]')) { duplicateSelected(); return; }
    if (e.target.closest('[data-ins-delete]')) { deleteSelected(); return; }
    if (e.target.closest('[data-ins-bold]')) {
      const ctx = findContext(st.selectedId);
      applyTextStyle({ weight: Number(ctx?.el.weight) >= 600 ? 400 : 600 });
      return;
    }
    if (e.target.closest('[data-ins-italic]')) {
      const ctx = findContext(st.selectedId);
      applyTextStyle({ italic: !ctx?.el.italic });
      return;
    }
    if (e.target.closest('[data-ins-align]')) {
      const ctx = findContext(st.selectedId);
      const order = ['left', 'center', 'right'];
      const next = order[(order.indexOf(ctx?.el.align || 'left') + 1) % order.length];
      applyTextStyle({ align: next });
      return;
    }
    const sizeBtn = e.target.closest('[data-ins-size]');
    if (sizeBtn) {
      const ctx = findContext(st.selectedId);
      if (ctx?.el.type === 'text') {
        applyTextStyle({ size: clamp((Number(ctx.el.size) || 22) + Number(sizeBtn.dataset.insSize) * 2, 8, 160) });
      }
      return;
    }
  }

  function onInput(e) {
    if (e.target.matches('[data-pdf-from], [data-pdf-to]')) {
      updatePdfSummary();
      return;
    }
    if (e.target === refs.title) {
      const clean = refs.title.value.slice(0, 30);
      nb.title = clean;
      document.title = `${clean || '未命名手帐'} · 蓝花楹手帐`;
      markDirty();
      return;
    }
    if (e.target.matches('[data-ins-text-color]')) {
      const ctx = findContext(st.selectedId);
      if (ctx?.el.type === 'text') {
        applyTextStyle({ color: e.target.value });
      }
      return;
    }
    if (e.target.matches('[data-ins-sticker-color]')) {
      const ctx = findContext(st.selectedId);
      if (ctx?.el.type === 'sticker') {
        pushGrouped('sticker-color');
        ctx.el.color = e.target.value;
        const node = nodeFor(ctx.el.id);
        const wrap = node?.querySelector('.el-sticker');
        if (wrap) wrap.style.color = e.target.value;
        markDirty();
      }
      return;
    }
    if (e.target.matches('[data-pp-custom]')) {
      applyPaper({ color: e.target.value }, { groupKey: 'paper-color' });
    }
  }

  function onChange(e) {
    if (e.target.matches('[data-pdf-from], [data-pdf-to]')) {
      syncExportMenu();
      return;
    }
    if (e.target.matches('[data-png-spine]')) {
      st.pngSpine = e.target.checked;
      syncExportMenu();
      return;
    }
    if (e.target === refs.insFont) {
      const ctx = findContext(st.selectedId);
      if (ctx?.el.type === 'text') applyTextStyle({ font: e.target.value });
      return;
    }
    if (e.target === refs.insFrame) {
      const ctx = findContext(st.selectedId);
      if (ctx?.el.type === 'image') {
        pushGrouped('image-frame');
        ctx.el.frame = e.target.value;
        const node = nodeFor(ctx.el.id);
        const frame = node?.querySelector('.el-image-inner');
        if (frame) {
          frame.classList.remove('frame-paper', 'frame-none', 'frame-round');
          frame.classList.add(`frame-${e.target.value}`);
        }
        markDirty();
      }
      return;
    }
    if (e.target === refs.ppTotal) {
      setTotalPages(e.target.value);
      return;
    }
    if (e.target === refs.title) {
      if (!nb.title.trim()) {
        nb.title = '未命名手帐';
        refs.title.value = nb.title;
      } else {
        nb.title = nb.title.trim();
        refs.title.value = nb.title;
      }
      markDirty();
    }
  }

  function onKeyDown(e) {
    if (st.busy || st.flipping || st.dragGhostActive) return;
    if (document.querySelector('.creator-overlay, .dialog-scrim, .export-overlay')) return;
    if (isTypingTarget(e.target)) return;
    const mod = e.metaKey || e.ctrlKey;

    if (!st.editMode) {
      if (mod && e.key === '0') {
        e.preventDefault();
        resetZoom();
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushAll();
        toast('已收好这本手帐', { duration: 1800, tone: 'success' });
        return;
      }
      if (e.key === 'Escape') {
        if (st.exportOpen) closeExportMenu();
        else if (st.autoPlaying) stopAutoPlay();
        return;
      }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        flipPage(-1);
        return;
      }
      if (['ArrowRight', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        flipPage(1);
      }
      return;
    }

    if (mod && e.key === '0') {
      e.preventDefault();
      resetZoom();
      return;
    }

    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      flushAll();
      toast('已收好这本手帐', { duration: 1800, tone: 'success' });
      return;
    }
    if (mod && e.key.toLowerCase() === 'd' && st.selectedId) {
      e.preventDefault();
      duplicateSelected();
      return;
    }
    if (!mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      setTool(st.tool === 'pen' ? 'select' : 'pen');
      return;
    }
    if (e.key === 'Escape') {
      if (st.exportOpen) { closeExportMenu(); return; }
      if (st.editingId) { finishEditing(); return; }
      if (st.panelOpen) { openPanel(false); return; }
      if (st.tool !== 'select') { setTool('select'); return; }
      if (st.selectedId) { deselect(); return; }
      if (st.noteMode) { setNoteMode(false); return; }
      if (st.editMode) { setEditMode(false); return; }
      return;
    }
    if (st.selectedId && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      nudge(...map[e.key]);
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedId) {
      e.preventDefault();
      deleteSelected();
      return;
    }
    if (e.key === 'Enter' && st.selectedId) {
      const ctx = findContext(st.selectedId);
      if (ctx?.el.type === 'text') {
        e.preventDefault();
        startEditingText(ctx.el.id, { push: true });
      }
      return;
    }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      flipPage(-1);
      return;
    }
    if (['ArrowRight', 'PageDown'].includes(e.key)) {
      e.preventDefault();
      flipPage(1);
    }
  }

  function onDocPointerDown(e) {
    if (!st.exportOpen) return;
    if (e.target.closest('.ed-export-wrap')) return;
    closeExportMenu();
  }

  function onAssetsChanged() {
    const hasMissing = nb.pages.some((p) => p.elements.some((el) => el.type === 'image' && !getImageAsset(el.assetId)));
    const ctx = findContext(st.selectedId);
    if (hasMissing || (ctx && ctx.el.type === 'image' && !getImageAsset(ctx.el.assetId))) {
      renderSpread();
    } else {
      syncInspector();
    }
  }

  function onSettingsChanged() {
    const settings = getSettings();
    if (settings.showFolio !== showFolio) {
      showFolio = settings.showFolio;
      renderSpread();
    }
    syncChrome();
  }

  function onLayoutChange() {
    if (st.noteMode) {
      syncPageLayout();
      return;
    }
    const nextSingle = window.matchMedia('(max-width: 820px)').matches;
    singleMode = nextSingle;
    if (nextSingle === isSingle()) {
      scheduleFit();
      return;
    }
    editor.classList.toggle('is-single-page', singleMode);
    if (!singleMode) spread = Math.floor(activePage / 2);
    renderSpread();
    scheduleFit();
  }

  let noteResizeTimer = 0;
  function onWindowResize() {
    if (!st.noteMode) return;
    window.clearTimeout(noteResizeTimer);
    noteResizeTimer = window.setTimeout(() => {
      if (!disposed && st.noteMode) syncPageLayout();
    }, 120);
  }

  /* ---------- Init ---------- */
  refs.title.addEventListener('blur', () => {
    if (!refs.title.value.trim()) {
      refs.title.value = '未命名手帐';
      nb.title = '未命名手帐';
      markDirty();
    }
  });
  refs.title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      refs.title.blur();
    }
  });

  editor.addEventListener('click', onClick);
  editor.addEventListener('input', onInput);
  editor.addEventListener('change', onChange);
  refs.book.addEventListener('pointerdown', onBookPointerDown);
  refs.book.addEventListener('dblclick', onBookDblClick);
  refs.book.addEventListener('wheel', onBookWheel, { passive: false });
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', onDocPointerDown);
  stage.addEventListener('dragenter', onDragEnter);
  stage.addEventListener('dragover', onDragOver);
  stage.addEventListener('dragleave', onDragLeave);
  stage.addEventListener('drop', onDrop);
  window.addEventListener('jacaranda:assets-changed', onAssetsChanged);
  window.addEventListener('pointerdown', trackPenPointer, true);
  window.addEventListener('pointermove', trackPenPointer, { capture: true, passive: true });
  window.addEventListener('pointerup', trackPenPointer, true);
  window.addEventListener('pointercancel', trackPenPointer, true);

  const unsubscribe = subscribe((type) => {
    if (type === 'settings') onSettingsChanged();
  });

  const resizeObserver = new ResizeObserver(scheduleFit);
  resizeObserver.observe(refs.viewport);
  const mq = window.matchMedia('(max-width: 820px)');
  mq.addEventListener('change', onLayoutChange);
  window.addEventListener('resize', onWindowResize);

  buildBinding();
  buildPagePanel();
  renderSpread();
  scheduleFit();
  updateHistoryButtons();
  syncInkPanel();
  syncAutoPlay();
  syncEditTools();
  syncNoteModeUI();
  setSaveState('saved');

  const introTimer = window.setTimeout(() => {
    if (!disposed) editor.classList.remove('is-entering');
  }, 900);

  function dispose() {
    if (disposed) return;
    if (inkSession?.teardown) inkSession.teardown();
    window.clearTimeout(autoTimer);
    invalidateSpreadTextures();
    if (curlTurn) {
      window.cancelAnimationFrame(curlTurn.raf);
      curlTurn = null;
    }
    flushAll();
    disposed = true;
    window.clearTimeout(introTimer);
    finishEditing();
    debouncedSave.cancel?.();
    unsubscribe();
    resizeObserver.disconnect();
    mq.removeEventListener('change', onLayoutChange);
    window.removeEventListener('resize', onWindowResize);
    window.clearTimeout(noteResizeTimer);
    editor.removeEventListener('click', onClick);
    editor.removeEventListener('input', onInput);
    editor.removeEventListener('change', onChange);
    refs.book.removeEventListener('pointerdown', onBookPointerDown);
    refs.book.removeEventListener('dblclick', onBookDblClick);
    refs.book.removeEventListener('wheel', onBookWheel);
    document.removeEventListener('keydown', onKeyDown);
    window.clearTimeout(viewAdjustTimer);
    document.querySelectorAll('.drag-ghost').forEach((ghost) => ghost.remove());
    document.querySelectorAll('.page-sheet.is-drop-target').forEach((sheet) => sheet.classList.remove('is-drop-target'));
    document.removeEventListener('pointerdown', onDocPointerDown);
    window.removeEventListener('jacaranda:assets-changed', onAssetsChanged);
    window.removeEventListener('pointerdown', trackPenPointer, true);
    window.removeEventListener('pointermove', trackPenPointer, true);
    window.removeEventListener('pointerup', trackPenPointer, true);
    window.removeEventListener('pointercancel', trackPenPointer, true);
    stage.removeEventListener('dragenter', onDragEnter);
    stage.removeEventListener('dragover', onDragOver);
    stage.removeEventListener('dragleave', onDragLeave);
    stage.removeEventListener('drop', onDrop);
    if (fitRaf) cancelAnimationFrame(fitRaf);
  }

  return {
    el: editor,
    insertItem,
    flush: flushAll,
    dispose,
  };
}