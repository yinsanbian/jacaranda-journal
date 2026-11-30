const LAV = '#AEB2E2';
const LAV_DEEP = '#8B90CE';
const SAGE = '#A9B79C';
const ROSE = '#DCAFA6';
const BUTTER = '#E8D5A5';

function blossom(cx, cy, r, opts = {}) {
  const {
    rot = 0,
    fill = LAV,
    opacity = 0.5,
    stroke = 'currentColor',
    sw = 1.05,
    center = '#C8A15F',
  } = opts;
  let petals = '';
  for (let i = 0; i < 5; i += 1) {
    const angle = rot + i * 72;
    petals += `<ellipse cx="${cx}" cy="${(cy - r * 0.51).toFixed(2)}" rx="${(r * 0.33).toFixed(2)}" ry="${(r * 0.5).toFixed(2)}" transform="rotate(${angle} ${cx} ${cy})" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"/>`;
  }
  return `<g>${petals}<circle cx="${cx}" cy="${cy}" r="${(r * 0.1).toFixed(2)}" fill="${center}" stroke="${stroke}" stroke-width="${(sw * 0.7).toFixed(2)}"/></g>`;
}

function leaf(cx, cy, len, rot, opts = {}) {
  const { fill = SAGE, opacity = 0.5, stroke = 'currentColor' } = opts;
  const w = len * 0.42;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
    <path d="M0 0C${len * 0.28} ${-w} ${len * 0.78} ${-w} ${len} 0C${len * 0.78} ${w} ${len * 0.28} ${w} 0 0Z" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="1"/>
    <path d="M${len * 0.1} 0H${len * 0.86}" stroke="${stroke}" stroke-opacity=".35" stroke-width=".8"/>
  </g>`;
}

function tape({ id, base, pattern, seed }) {
  const patternMarkup = {
    grid: `<pattern id="tp-${id}" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
        <path d="M0 0H15V15" fill="none" stroke="#3E3A55" stroke-opacity=".3" stroke-width="1"/>
      </pattern>`,
    dots: `<pattern id="tp-${id}" width="20" height="20" patternUnits="userSpaceOnUse">
        <circle cx="5" cy="5" r="2.1" fill="#8D5762" fill-opacity=".38"/>
        <circle cx="15" cy="15" r="1.4" fill="#8D5762" fill-opacity=".3"/>
      </pattern>`,
    petals: `<pattern id="tp-${id}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
        <g fill="#4A5560" fill-opacity=".34">
          <ellipse cx="17" cy="12" rx="3" ry="5"/>
          <ellipse cx="12" cy="17" rx="5" ry="3"/>
          <ellipse cx="22" cy="17" rx="5" ry="3"/>
          <ellipse cx="17" cy="22" rx="3" ry="5"/>
        </g>
      </pattern>`,
    stripes: `<pattern id="tp-${id}" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
        <path d="M0 4H18M0 13H18" stroke="#4E5B48" stroke-opacity=".32" stroke-width="1.2"/>
      </pattern>`,
  }[pattern];

  return `<svg viewBox="0 0 300 68" preserveAspectRatio="none" fill="none">
    <defs>
      ${patternMarkup}
      <filter id="tear-${id}" x="-8%" y="-30%" width="116%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.02 0.55" numOctaves="2" seed="${seed}" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <linearGradient id="sheen-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".4"/>
        <stop offset=".38" stop-color="#fff" stop-opacity=".05"/>
        <stop offset="1" stop-color="#000" stop-opacity=".035"/>
      </linearGradient>
    </defs>
    <g filter="url(#tear-${id})">
      <rect x="5" y="5" width="290" height="58" fill="${base}" fill-opacity=".88"/>
      <rect x="5" y="5" width="290" height="58" fill="url(#tp-${id})"/>
      <rect x="5" y="5" width="290" height="58" fill="url(#sheen-${id})"/>
    </g>
  </svg>`;
}

const sprigSvg = `<svg viewBox="0 0 140 160" fill="none">
  <path d="M24 152C37 124 48 98 62 74 75 52 91 32 112 18" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  ${leaf(35, 130, 22, -44)}
  ${leaf(44, 112, 19, 54)}
  ${leaf(52, 94, 22, -38)}
  ${leaf(61, 77, 18, 52)}
  ${leaf(73, 58, 20, -33)}
  ${leaf(84, 41, 16, 56)}
  <path d="M63 72c9-2 16-9 20-17M95 29c4-4 8-7 13-9" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>
  ${blossom(91, 46, 16, { rot: 18 })}
  ${blossom(116, 23, 12, { rot: 46, opacity: 0.44 })}
  ${blossom(76, 62, 9, { rot: -12, opacity: 0.36 })}
  <circle cx="66" cy="78" r="2.4" fill="${LAV_DEEP}" fill-opacity=".55"/>
  <circle cx="81" cy="28" r="2" fill="${LAV_DEEP}" fill-opacity=".4"/>
  <ellipse cx="42" cy="48" rx="4" ry="2.4" fill="${LAV_DEEP}" fill-opacity=".28" transform="rotate(-36 42 48)"/>
  <ellipse cx="104" cy="66" rx="3.4" ry="2" fill="${LAV_DEEP}" fill-opacity=".22" transform="rotate(24 104 66)"/>
</svg>`;

const floretSvg = `<svg viewBox="0 0 120 120" fill="none">
  ${[0, 72, 144, 216, 288].map((a) => `<path d="M60 60C46 48 45 31 53 20.5 57.6 14 67 14.4 69.6 23.5 72.5 33.5 71 46.5 60 60Z" transform="rotate(${a} 60 60)" fill="${LAV}" fill-opacity=".48" stroke="currentColor" stroke-width="1.15"/>`).join('')}
  <path d="M60 60V39M60 60l18-11M60 60l-17-12M60 60l8 20" stroke="currentColor" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>
  <circle cx="60" cy="60" r="5.2" fill="#C8A15F" fill-opacity=".9" stroke="currentColor" stroke-width="1"/>
  <circle cx="60" cy="39" r="1.2" fill="currentColor" fill-opacity=".5"/>
  <circle cx="78" cy="49" r="1.2" fill="currentColor" fill-opacity=".5"/>
  <circle cx="43" cy="48" r="1.2" fill="currentColor" fill-opacity=".5"/>
  <circle cx="68" cy="80" r="1.2" fill="currentColor" fill-opacity=".5"/>
</svg>`;

const leafSvg = `<svg viewBox="0 0 120 160" fill="none">
  <path d="M60 152C57 120 59 82 62 24" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  ${leaf(61, 128, 27, -48)}
  ${leaf(61, 110, 24, 50)}
  ${leaf(62, 90, 28, -42)}
  ${leaf(62, 72, 23, 54)}
  ${leaf(63, 54, 25, -38)}
  ${leaf(63, 38, 20, 48)}
  <path d="M62 26c-3-6-3-11-1-16" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>
  <circle cx="61" cy="18" r="2" fill="${SAGE}" stroke="currentColor" stroke-width=".8"/>
</svg>`;

const cornerSvg = `<svg viewBox="0 0 160 160" fill="none">
  <path d="M6 154C30 126 44 100 74 82 98 67 120 60 152 56" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  ${leaf(38, 128, 22, -55)}
  ${leaf(52, 112, 19, 62)}
  ${leaf(67, 94, 22, -40)}
  ${leaf(84, 80, 18, 66)}
  <path d="M108 66c6-6 12-9 21-11" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>
  ${blossom(118, 60, 15, { rot: 8 })}
  ${blossom(144, 42, 10, { rot: 40, opacity: 0.4 })}
  ${blossom(98, 78, 8, { rot: -18, opacity: 0.3 })}
</svg>`;

const coffeeSvg = `<svg viewBox="0 0 120 120" fill="none">
  <path d="M26 50h54v27c0 11.6-8.8 20-20 20H46c-11.2 0-20-8.4-20-20V50Z" fill="#FBF6EB" stroke="currentColor" stroke-width="1.4"/>
  <path d="M80 57h5.5c6.4 0 11.5 4.7 11.5 10.5S92.5 78 86 78h-6" stroke="currentColor" stroke-width="1.4"/>
  <path d="M35 103h40" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M43 39c-3-5 4-8 1-14M58 39c-3-5 4-8 1-14M73 39c-3-5 4-8 1-14" stroke="${LAV_DEEP}" stroke-opacity=".65" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M52 72c2.6-3.3 6.2-5 11-5 4 0 7.6 1.4 10.4 4.2-3.8 1-8.4 1.4-12.6 1-2.8-.2-5.7-.1-8.8.8Z" fill="${ROSE}" fill-opacity=".38" stroke="currentColor" stroke-width=".9"/>
  ${blossom(58, 14, 8, { opacity: 0.32, rot: 20 })}
</svg>`;

const envelopeSvg = `<svg viewBox="0 0 130 104" fill="none">
  <rect x="10" y="24" width="110" height="72" rx="2.5" fill="#FBF6EB" stroke="currentColor" stroke-width="1.3"/>
  <path d="M12 27 65 64l53-37" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M12 93 44 66M118 93 86 66" stroke="currentColor" stroke-opacity=".5" stroke-width="1"/>
  <path d="M18 30h12M100 30h12M18 90h10M102 90h10" stroke="${LAV_DEEP}" stroke-width="2" stroke-dasharray="3 3" stroke-opacity=".6"/>
  <circle cx="65" cy="64" r="10" fill="${LAV}" fill-opacity=".4" stroke="currentColor" stroke-width="1"/>
  ${blossom(65, 64, 6.5, { opacity: 0.5, sw: 0.9 })}
</svg>`;

const stampSvg = `<svg viewBox="0 0 100 124" fill="none">
  <rect x="7" y="7" width="86" height="110" fill="#FCF8EE" stroke="currentColor" stroke-width="3.4" stroke-dasharray="1 5" stroke-linecap="round"/>
  <rect x="15" y="15" width="70" height="94" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-width=".8"/>
  <path d="M15 47h70M15 78h70" stroke="currentColor" stroke-opacity=".18" stroke-width=".7"/>
  ${blossom(50, 58, 15, { opacity: 0.4 })}
  <text x="50" y="88" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="6.4" letter-spacing="2.2" fill="currentColor">JACARANDA</text>
  <text x="50" y="97" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="5.2" letter-spacing="1.6" fill="currentColor" fill-opacity=".7">POST · 02</text>
  <circle cx="82" cy="22" r="9" fill="none" stroke="${ROSE}" stroke-opacity=".5" stroke-width="1.2"/>
  <path d="M76 24c3-4 8-5 12-3" stroke="${ROSE}" stroke-opacity=".5" stroke-width="1"/>
</svg>`;

const stickySvg = `<svg viewBox="0 0 130 130" fill="none">
  <g transform="rotate(-2.5 65 65)">
    <rect x="14" y="17" width="103" height="100" rx="1" fill="#F8ECCB" stroke="currentColor" stroke-opacity=".35"/>
    <path d="M117 93v24H93L117 93Z" fill="#EBDAB4" stroke="currentColor" stroke-opacity=".3"/>
    <path d="M22 48h22M22 60h22M22 72h14" stroke="currentColor" stroke-opacity=".28" stroke-width="1.1"/>
    <rect x="35" y="8" width="58" height="18" fill="${LAV}" fill-opacity=".75" stroke="currentColor" stroke-opacity=".15"/>
    <path d="M35 11c2 0 2 12 0 12M93 11c-2 0-2 12 0 12" stroke="currentColor" stroke-opacity=".18"/>
    ${blossom(86, 78, 13, { opacity: 0.38 })}
    <path d="M72 96c6-2 12-1 17 2" stroke="currentColor" stroke-opacity=".3" stroke-width="1"/>
  </g>
</svg>`;

const clipSvg = `<svg viewBox="0 0 80 120" fill="none">
  <defs>
    <linearGradient id="clipg-__ID__" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E9E5DC"/>
      <stop offset=".4" stop-color="#FBFAF6"/>
      <stop offset=".62" stop-color="#A9A39A"/>
      <stop offset="1" stop-color="#F0ECE3"/>
    </linearGradient>
  </defs>
  <path d="M48 18v64c0 12-9 22-21 22s-21-10-21-22V34c0-9 7-16 16-16s16 7 16 16v48c0 5-4 9-9 9s-9-4-9-9V42" stroke="currentColor" stroke-opacity=".28" stroke-width="9" stroke-linecap="round"/>
  <path d="M48 18v64c0 12-9 22-21 22s-21-10-21-22V34c0-9 7-16 16-16s16 7 16 16v48c0 5-4 9-9 9s-9-4-9-9V42" stroke="url(#clipg-__ID__)" stroke-width="6" stroke-linecap="round"/>
  <path d="M46 22v60" stroke="#fff" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/>
</svg>`;

const bowSvg = `<svg viewBox="0 0 120 104" fill="none">
  <path d="M60 52C46 36 30 30 21 37 10 45 14 63 28 68c12 4 23-1 32-16Z" fill="${ROSE}" fill-opacity=".42" stroke="currentColor" stroke-width="1.2"/>
  <path d="M60 52c14-16 30-22 39-15 11 8 7 26-7 31-12 4-23-1-32-16Z" fill="${ROSE}" fill-opacity=".42" stroke="currentColor" stroke-width="1.2"/>
  <path d="M56 62c-3 12-10 21-22 28M64 62c3 12 10 21 22 28" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M56 62c-8 8-15 12-25 14M64 62c8 8 15 12 25 14" stroke="${ROSE}" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>
  <rect x="52" y="46" width="16" height="17" rx="4.5" fill="#F4E2DB" stroke="currentColor" stroke-width="1.2"/>
  <path d="M36 47c5-2 11-2 16 0M84 47c-5-2-11-2-16 0" stroke="currentColor" stroke-opacity=".25" stroke-width=".9"/>
</svg>`;

const sparkleSvg = `<svg viewBox="0 0 110 110" fill="none">
  <path d="M50 16c2.4 16 9.2 22.8 25.2 25.2C59.2 43.6 52.4 50.4 50 66.4 47.6 50.4 40.8 43.6 24.8 41.2 40.8 38.8 47.6 32 50 16Z" fill="${LAV}" fill-opacity=".35" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M83 58c1.2 7.8 4.6 11.2 12.4 12.4-7.8 1.2-11.2 4.6-12.4 12.4-1.2-7.8-4.6-11.2-12.4-12.4C78.4 69.2 81.8 65.8 83 58Z" fill="#C8A15F" fill-opacity=".5" stroke="currentColor" stroke-width="1"/>
  <path d="M30 73c.8 5.4 3.2 7.8 8.6 8.6-5.4.8-7.8 3.2-8.6 8.6-.8-5.4-3.2-7.8-8.6-8.6 5.4-.8 7.8-3.2 8.6-8.6Z" fill="${LAV}" fill-opacity=".35" stroke="currentColor" stroke-width=".9"/>
  <circle cx="84" cy="30" r="2" fill="currentColor" fill-opacity=".45"/>
  <circle cx="22" cy="52" r="1.5" fill="currentColor" fill-opacity=".35"/>
</svg>`;

const moonSvg = `<svg viewBox="0 0 100 100" fill="none">
  <path d="M67 14a36 36 0 1 0 0 72 42 42 0 0 1 0-72Z" fill="#F2E5C0" fill-opacity=".55" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
  <path d="M70 34c.8 5.4 3.2 7.8 8.6 8.6-5.4.8-7.8 3.2-8.6 8.6-.8-5.4-3.2-7.8-8.6-8.6 5.4-.8 7.8-3.2 8.6-8.6Z" fill="${LAV_DEEP}" fill-opacity=".48" stroke="currentColor" stroke-width=".8"/>
  <circle cx="40" cy="30" r="1.8" fill="currentColor" fill-opacity=".4"/>
  <circle cx="28" cy="70" r="1.3" fill="currentColor" fill-opacity=".35"/>
  <circle cx="55" cy="78" r="1.6" fill="currentColor" fill-opacity=".3"/>
</svg>`;

const tagSvg = `<svg viewBox="0 0 150 92" fill="none">
  <path d="M18 18h68l22 22-14 26H18z" fill="#F8EFD9" stroke="currentColor" stroke-width="1.2"/>
  <path d="M86 18l22 22-14 26" stroke="currentColor" stroke-width="1.2"/>
  <circle cx="31" cy="42" r="3.4" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <path d="M27 40c-9-6-15-11-15-17 0-4 5-6 8-2 2 2 3 5 4 7 1-5 3-9 7-9 4 0 6 4 3 9-3 5-7 8-7 12" stroke="${LAV_DEEP}" stroke-opacity=".65" stroke-width="1.2" stroke-linecap="round"/>
  <text x="55" y="39" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="10" letter-spacing="3" fill="currentColor">TODAY</text>
  <path d="M43 50h36M47 57h28" stroke="currentColor" stroke-opacity=".25" stroke-width="1"/>
  ${blossom(99, 64, 7, { opacity: 0.4, sw: 0.85 })}
</svg>`;

const watercolorSticker = (id, name, group, file, w = 220, h = 220, extra = {}) => ({
  id,
  name,
  group,
  style: 'watercolor',
  w,
  h,
  src: `/assets/stickers/${file}`,
  ...extra,
});

export const STICKERS = [
  watercolorSticker('wc-sprig', '水彩蓝花楹枝', '花卉', 'botanical-sprig.png', 230, 230),
  watercolorSticker('wc-floret', '水彩蓝花楹', '花卉', 'floret.png', 156, 156),
  watercolorSticker('wc-eucalyptus', '水彩尤加利叶', '花卉', 'eucalyptus.png', 210, 210),
  watercolorSticker('wc-bouquet', '干花花束', '花卉', 'bouquet.png', 210, 210),
  watercolorSticker('wc-coffee', '水彩咖啡', '文具', 'coffee.png', 220, 220),
  watercolorSticker('wc-envelope', '水彩花笺', '文具', 'envelope.png', 230, 230),
  watercolorSticker('wc-stamp', '水彩邮票', '文具', 'stamp.png', 190, 190),
  watercolorSticker('wc-ribbon', '水彩缎带', '装饰', 'ribbon.png', 230, 230),
  watercolorSticker('wc-moon', '水彩弯月', '装饰', 'moon.png', 190, 190),
  watercolorSticker('wc-tag', '水彩吊牌', '装饰', 'kraft-tag.png', 210, 210),
  watercolorSticker('wc-petals', '蓝花楹落瓣', '装饰', 'petal-cluster.png', 230, 230),
  watercolorSticker('wc-washi-grid', '水彩格纹胶带', '胶带', 'washi-lavender-grid.png', 288, 72, { tape: true, srcW: 2048, srcH: 512 }),
  watercolorSticker('wc-washi-petal', '水彩落樱胶带', '胶带', 'washi-blush-petal.png', 288, 72, { tape: true, srcW: 2048, srcH: 512 }),
  watercolorSticker('wc-washi-stripe', '水彩细线胶带', '胶带', 'washi-sage-stripe.png', 288, 72, { tape: true, srcW: 2048, srcH: 512 }),
  watercolorSticker('wc-washi-dot', '水彩雏菊胶带', '胶带', 'washi-butter-dot.png', 288, 72, { tape: true, srcW: 2048, srcH: 512 }),
  { id: 'jacaranda-sprig', name: '蓝花楹枝', group: '花卉', w: 210, h: 240, svg: sprigSvg },
  { id: 'jacaranda-floret', name: '蓝花楹朵', group: '花卉', w: 112, h: 112, svg: floretSvg },
  { id: 'leaf-sprig', name: '尤加利叶', group: '花卉', w: 138, h: 184, svg: leafSvg },
  { id: 'corner-bloom', name: '花枝角饰', group: '花卉', w: 178, h: 178, svg: cornerSvg },
  { id: 'coffee-cup', name: '晨间咖啡', group: '文具', w: 140, h: 140, svg: coffeeSvg },
  { id: 'love-letter', name: '花笺信封', group: '文具', w: 160, h: 128, svg: envelopeSvg },
  { id: 'postage-stamp', name: '植物邮票', group: '文具', w: 100, h: 124, svg: stampSvg },
  { id: 'sticky-note', name: '便签纸', group: '文具', w: 138, h: 138, svg: stickySvg },
  { id: 'paperclip', name: '金属回形针', group: '文具', w: 58, h: 88, svg: clipSvg },
  { id: 'satin-bow', name: '缎带蝴蝶结', group: '装饰', w: 138, h: 120, svg: bowSvg },
  { id: 'sparkles', name: '星屑', group: '装饰', w: 130, h: 130, svg: sparkleSvg },
  { id: 'crescent-moon', name: '弯月', group: '装饰', w: 112, h: 112, svg: moonSvg },
  { id: 'today-tag', name: 'TODAY 吊牌', group: '装饰', w: 168, h: 104, svg: tagSvg },
  { id: 'washi-grid', name: '格纹胶带', group: '胶带', w: 280, h: 64, tape: true, srcW: 300, srcH: 68, svg: tape({ id: 'wg', base: '#C9CBEC', pattern: 'grid', seed: 3 }) },
  { id: 'washi-dot', name: '落樱胶带', group: '胶带', w: 280, h: 64, tape: true, srcW: 300, srcH: 68, svg: tape({ id: 'wd', base: '#F0D4CC', pattern: 'dots', seed: 7 }) },
  { id: 'washi-petal', name: '花瓣胶带', group: '胶带', w: 280, h: 64, tape: true, srcW: 300, srcH: 68, svg: tape({ id: 'wp', base: '#E9E5F2', pattern: 'petals', seed: 11 }) },
  { id: 'washi-stripe', name: '细线胶带', group: '胶带', w: 280, h: 64, tape: true, srcW: 300, srcH: 68, svg: tape({ id: 'ws', base: '#DCE7D4', pattern: 'stripes', seed: 5 }) },
];

export const STICKER_MAP = Object.fromEntries(STICKERS.map((s) => [s.id, s]));

export function stickerMarkup(sticker, instanceKey) {
  return sticker.svg ? sticker.svg.replaceAll('__ID__', instanceKey) : '';
}

export const COVER_ART = [
  { id: 'herbarium', name: '植物标本', src: '/assets/covers/herbarium.jpg' },
  { id: 'atelier', name: '纸上工坊', src: '/assets/covers/atelier.jpg' },
  { id: 'dusk', name: '黄昏线装', src: '/assets/covers/dusk.jpg' },
];

export const PAPER_TYPES = [
  { id: 'grid', name: '方格纸', desc: '自由涂写，整齐轻盈', icon: 'grid' },
  { id: 'lined', name: '横线纸', desc: '书写笔记，舒展从容', icon: 'lines' },
  { id: 'dot', name: '点阵纸', desc: '无拘束的落笔节奏', icon: 'dots' },
  { id: 'blank', name: '白纸', desc: '留给拼贴与想象', icon: 'blank' },
];

export const PAPER_COLORS = [
  { name: '象牙', value: '#FBF8F1' },
  { name: '奶油', value: '#F8F0DE' },
  { name: '米灰', value: '#F1EDE6' },
  { name: '雾紫', value: '#F2F1F8' },
  { name: '鼠尾草', value: '#EEF3EB' },
  { name: '雾蓝', value: '#EDF2F5' },
  { name: '杏粉', value: '#F9EFEA' },
  { name: '牛皮', value: '#E8DAC3' },
  { name: '暮色', value: '#2F2D33' },
];

export const TEXT_COLORS = ['#2B2723', '#6F6559', '#8B90CE', '#B07462', '#7C8A73', '#C4A268', '#F5EFE3'];

export const COVER_COLORS = [
  { name: '蓝花楹', value: '#8C90CB' },
  { name: '午夜蓝', value: '#3E4463' },
  { name: '鼠尾草', value: '#8D9B87' },
  { name: '赤陶', value: '#B97C62' },
  { name: '燕麦', value: '#D3C4A8' },
  { name: '胭脂', value: '#D8A8A5' },
  { name: '炭黑', value: '#33313A' },
  { name: '象牙', value: '#EFE6D6' },
];

export const COVER_TEXTURES = [
  { id: 'linen', name: '亚麻' },
  { id: 'leather', name: '皮革' },
  { id: 'paper', name: '纸感' },
  { id: 'frost', name: '霜面' },
];

export const COVER_PATTERNS = [
  { id: 'none', name: '素面' },
  { id: 'bloom', name: '花影' },
  { id: 'sprig', name: '枝蔓' },
  { id: 'arcs', name: '线迹' },
];

export const BINDINGS = [
  { id: 'rings', name: '线圈', desc: '活页本' },
  { id: 'stitch', name: '缝线', desc: '线装本' },
  { id: 'none', name: '无线', desc: '裸脊本' },
];

export const PAGE_TEMPLATES = [
  { id: 'blank', name: '空白起页' },
  { id: 'title', name: '标题页' },
  { id: 'date', name: '日期页' },
];

export const DEFAULT_CATEGORIES = [
  { id: 'journal', name: '手帐', color: '#8C90CB' },
  { id: 'notes', name: '笔记', color: '#8D9B87' },
  { id: 'diary', name: '日记', color: '#C99C8B' },
];

export const STARTERS = [
  {
    id: 'starter-journal',
    title: '花间手帐',
    categoryId: 'journal',
    kicker: 'BOTANICAL JOURNAL',
    cover: { color: '#8C90CB', texture: 'linen', pattern: 'bloom', art: '/assets/covers/herbarium.jpg', showTitle: false },
    binding: 'rings',
    paper: { type: 'grid', color: '#FBF8F1', margin: false },
    pageCount: 16,
    template: 'title',
  },
  {
    id: 'starter-notes',
    title: '晨间笔记',
    categoryId: 'notes',
    kicker: 'MORNING NOTES',
    cover: { color: '#3E4463', texture: 'leather', pattern: 'arcs', art: '/assets/covers/atelier.jpg', showTitle: false },
    binding: 'stitch',
    paper: { type: 'lined', color: '#F8F0DE', margin: true },
    pageCount: 24,
    template: 'date',
  },
  {
    id: 'starter-diary',
    title: '晚风日记',
    categoryId: 'diary',
    kicker: 'EVENING DIARY',
    cover: { color: '#D3C4A8', texture: 'paper', pattern: 'sprig', art: '/assets/covers/dusk.jpg', showTitle: false },
    binding: 'none',
    paper: { type: 'lined', color: '#F2F1F8', margin: false },
    pageCount: 32,
    template: 'date',
  },
];