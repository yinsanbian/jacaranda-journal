import { sanitizeFilename, downloadDataUrl, wait, loadImage } from './utils.js';
import { PAGE_W, PAGE_H } from './model.js';
import { toast } from '../ui/toast.js';

function createOverlay({ title, detail, cancellable = false }) {
  const host = document.getElementById('overlay-root');
  const el = document.createElement('div');
  el.className = 'export-overlay';
  el.innerHTML = `
    <div class="export-scrim"></div>
    <div class="export-card" role="status" aria-live="polite">
      <div class="export-mark" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none">
          <g stroke="currentColor" stroke-width="1.6">
            <ellipse cx="32" cy="22" rx="8" ry="12" fill="currentColor" fill-opacity=".12"/>
            <ellipse cx="32" cy="22" rx="8" ry="12" transform="rotate(72 32 34)" fill="currentColor" fill-opacity=".12"/>
            <ellipse cx="32" cy="22" rx="8" ry="12" transform="rotate(144 32 34)" fill="currentColor" fill-opacity=".12"/>
            <ellipse cx="32" cy="22" rx="8" ry="12" transform="rotate(216 32 34)" fill="currentColor" fill-opacity=".12"/>
            <ellipse cx="32" cy="22" rx="8" ry="12" transform="rotate(288 32 34)" fill="currentColor" fill-opacity=".12"/>
          </g>
        </svg>
      </div>
      <span class="export-kicker">PREPARING YOUR PAGES</span>
      <h3>${title}</h3>
      <p data-export-detail>${detail}</p>
      <div class="export-bar"><span></span></div>
      <div class="export-foot">
        <span data-export-percent>0%</span>
        ${cancellable ? '<button class="btn btn-ghost btn-sm" type="button" data-export-cancel>取消导出</button>' : ''}
      </div>
    </div>
  `;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));

  let cancelled = false;
  const cancelBtn = el.querySelector('[data-export-cancel]');
  cancelBtn?.addEventListener('click', () => {
    cancelled = true;
    cancelBtn.textContent = '正在停止…';
    cancelBtn.disabled = true;
  });

  const detailEl = el.querySelector('[data-export-detail]');
  const percentEl = el.querySelector('[data-export-percent]');
  const bar = el.querySelector('.export-bar span');

  return {
    el,
    get cancelled() {
      return cancelled;
    },
    setDetail(text) {
      detailEl.textContent = text;
    },
    setProgress(value) {
      const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
      percentEl.textContent = `${pct}%`;
      bar.style.width = `${pct}%`;
    },
    close() {
      el.classList.add('is-leaving');
      window.setTimeout(() => el.remove(), 380);
    },
  };
}

async function prepareTapeImages(root) {
  const tapes = [...root.querySelectorAll('.el-tape-art')];
  await Promise.all(tapes.map(async (tape) => {
    try {
      const cs = getComputedStyle(tape);
      const raw = cs.borderImageSource;
      const match = /^url\((["']?)(.*)\1\)$/.exec(raw);
      const source = match?.[2];
      if (!source) return;
      const img = await loadImage(source);
      const srcW = img.naturalWidth || 300;
      const srcH = img.naturalHeight || 68;
      const w = Math.max(2, tape.offsetWidth);
      const h = Math.max(2, tape.offsetHeight);
      if (!w || !h) return;

      const q = 3;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * q);
      canvas.height = Math.round(h * q);
      const g = canvas.getContext('2d');
      g.scale(q, q);
      const endRatio = 0.08;
      const endDest = Math.max(2, (h / srcH) * srcW * endRatio);
      const midSrcW = Math.max(1, srcW * (1 - endRatio * 2));
      const midW = (h / srcH) * midSrcW;

      g.drawImage(img, 0, 0, srcW * endRatio, srcH, 0, 0, endDest, h);
      let x = endDest;
      let guard = 0;
      while (x < w - endDest - 0.4 && guard < 200) {
        const drawW = Math.min(midW, w - endDest - x);
        const srcPart = (drawW / midW) * midSrcW;
        g.drawImage(img, srcW * endRatio, 0, srcPart, srcH, x, 0, drawW, h);
        x += drawW;
        guard += 1;
      }
      g.drawImage(img, srcW * (1 - endRatio), 0, srcW * endRatio, srcH, w - endDest, 0, endDest, h);

      const out = document.createElement('img');
      out.src = canvas.toDataURL('image/png');
      out.alt = '';
      out.style.width = '100%';
      out.style.height = '100%';
      out.style.objectFit = 'contain';
      out.style.display = 'block';
      tape.style.borderWidth = '0';
      tape.style.borderImageSource = 'none';
      tape.classList.remove('el-tape-art');
      tape.replaceChildren(out);
    } catch (err) {
      console.warn('[export] tape raster failed', err);
    }
  }));
}

function withTimeout(task, ms, label = 'TIMEOUT') {
  let timer = 0;
  return Promise.race([
    task,
    new Promise((_, reject) => {
      timer = window.setTimeout(() => reject(new Error(label)), ms);
    }),
  ]).finally(() => window.clearTimeout(timer));
}

async function settleExportNode(node) {
  await prepareTapeImages(node);
  try {
    await withTimeout(document.fonts.ready, 1500, 'FONT_TIMEOUT');
  } catch {
    /* fonts may not be ready */
  }
  const imgs = [...node.querySelectorAll('img')];
  await Promise.all(imgs.map(async (img) => {
    img.loading = 'eager';
    if (!img.complete) {
      await withTimeout(new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      }), 1500, 'IMAGE_TIMEOUT').catch(() => {});
    }
    if (img.decode) await withTimeout(img.decode().catch(() => {}), 1500, 'DECODE_TIMEOUT').catch(() => {});
  }));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function captureNode(node, { scale, type = 'png', width, height, cacheBust = true, skipFonts = false, timeout = 15000, retry = true }) {
  const { toPng, toJpeg } = await import('html-to-image');
  const fn = type === 'jpeg' ? toJpeg : toPng;
  const options = {
    pixelRatio: scale,
    cacheBust,
    skipFonts,
    width,
    height,
    backgroundColor: '#fbf8f1',
    ...(type === 'jpeg' ? { quality: 0.94 } : {}),
  };
  try {
    return await withTimeout(fn(node, options), timeout, 'CAPTURE_TIMEOUT');
  } catch (err) {
    if (!retry || err?.message === 'CAPTURE_TIMEOUT') throw err;
    console.warn('[export] first attempt failed, retrying without font embedding', err);
    return await withTimeout(fn(node, { ...options, skipFonts: true }), timeout, 'CAPTURE_TIMEOUT');
  }
}

function drawSpreadSpine(ctx, width, height, unit, binding, spineStyle = 'classic', coverColor = '#8C90CB') {
  const cx = width / 2;
  const seamW = 130 * unit;
  const gutterW = 84 * unit;
  const style = ['minimal', 'ribbon', 'botanical', 'stitch'].includes(spineStyle) ? spineStyle : 'classic';

  ctx.save();

  let g = ctx.createLinearGradient(cx - seamW / 2 - gutterW, 0, cx - seamW / 2, 0);
  g.addColorStop(0, 'rgba(40,32,24,0)');
  g.addColorStop(1, 'rgba(40,32,24,0.10)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - seamW / 2 - gutterW, 0, gutterW, height);

  g = ctx.createLinearGradient(cx + seamW / 2, 0, cx + seamW / 2 + gutterW, 0);
  g.addColorStop(0, 'rgba(40,32,24,0.11)');
  g.addColorStop(1, 'rgba(40,32,24,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx + seamW / 2, 0, gutterW, height);

  g = ctx.createLinearGradient(cx - seamW / 2, 0, cx + seamW / 2, 0);
  g.addColorStop(0, 'rgba(48,38,26,0)');
  g.addColorStop(0.36, 'rgba(48,38,26,0.04)');
  g.addColorStop(0.494, 'rgba(48,38,26,0.15)');
  g.addColorStop(0.5, 'rgba(48,38,26,0.20)');
  g.addColorStop(0.506, 'rgba(48,38,26,0.15)');
  g.addColorStop(0.64, 'rgba(48,38,26,0.04)');
  g.addColorStop(1, 'rgba(48,38,26,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - seamW / 2, 0, seamW, height);
  ctx.fillStyle = 'rgba(48,38,26,0.10)';
  ctx.fillRect(cx - 0.75 * unit, 0, 1.5 * unit, height);

  const drawStitch = () => {
    ctx.save();
    ctx.setLineDash([8 * unit, 9 * unit]);
    ctx.strokeStyle = 'rgba(105,96,82,0.5)';
    ctx.lineWidth = unit;
    ctx.beginPath();
    ctx.moveTo(cx, height * 0.05);
    ctx.lineTo(cx, height * 0.95);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(104,94,78,0.55)';
    ctx.lineWidth = 1.4 * unit;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i += 1) {
      const y = height * (0.05 + i * 0.115);
      for (const angle of [22, -22]) {
        ctx.save();
        ctx.translate(cx, y);
        ctx.rotate((angle * Math.PI) / 180);
        ctx.beginPath();
        ctx.moveTo(-15 * unit, 0);
        ctx.lineTo(15 * unit, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  };

  if (style === 'minimal') {
    ctx.fillStyle = 'rgba(58,44,28,0.28)';
    ctx.fillRect(cx - 0.6 * unit, height * 0.024, 1.2 * unit, height * 0.952);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(cx + 0.8 * unit, height * 0.024, 0.5 * unit, height * 0.952);
  } else if (style === 'ribbon') {
    const w = 12 * unit;
    const x = cx - w / 2;
    const top = height * 0.022;
    const h = height * 0.956;
    ctx.save();
    ctx.shadowColor = 'rgba(30,24,18,0.24)';
    ctx.shadowBlur = 5 * unit;
    ctx.shadowOffsetY = 2 * unit;
    ctx.fillStyle = coverColor || '#8C90CB';
    ctx.fillRect(x, top, w, h);
    ctx.shadowColor = 'transparent';
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.3)');
    g.addColorStop(0.26, 'rgba(255,255,255,0.04)');
    g.addColorStop(0.68, 'rgba(0,0,0,0.1)');
    g.addColorStop(1, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, w, h);
    ctx.beginPath();
    ctx.rect(x, top, w, h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = Math.max(1, 0.6 * unit);
    ctx.beginPath();
    for (let y = top; y < top + h; y += 7 * unit) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + w * 0.7);
    }
    ctx.stroke();
    ctx.restore();
  } else if (style === 'botanical') {
    ctx.save();
    ctx.strokeStyle = 'rgba(92,78,56,0.5)';
    ctx.lineWidth = 1.1 * unit;
    ctx.beginPath();
    ctx.moveTo(cx, height * 0.035);
    ctx.bezierCurveTo(cx - 4 * unit, height * 0.34, cx + 4 * unit, height * 0.64, cx, height * 0.965);
    ctx.stroke();
    const leaf = (y, dir, rot) => {
      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(dir * 4 * unit, -4 * unit, dir * 11 * unit, -2 * unit, dir * 14 * unit, 3 * unit);
      ctx.bezierCurveTo(dir * 10 * unit, 6 * unit, dir * 4 * unit, 4 * unit, 0, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(126,108,76,0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92,78,56,0.52)';
      ctx.lineWidth = 0.85 * unit;
      ctx.stroke();
      ctx.restore();
    };
    for (let i = 0; i < 9; i += 1) {
      const y = height * (0.09 + i * 0.1);
      leaf(y, i % 2 ? 1 : -1, i % 2 ? 0.65 : -0.65);
    }
    ctx.restore();
  } else if (style === 'stitch') {
    drawStitch();
  } else if (binding === 'rings') {
    const rw = 29 * unit;
    const rh = 7.5 * unit;
    const top = height * 0.032 + rh;
    const bottom = height * 0.968 - rh;
    for (let i = 0; i < 8; i += 1) {
      const y = top + (bottom - top) * (i / 7);
      ctx.save();
      ctx.shadowColor = 'rgba(40,34,26,0.28)';
      ctx.shadowBlur = 4 * unit;
      ctx.shadowOffsetY = 2 * unit;
      const fill = ctx.createLinearGradient(0, y - rh, 0, y + rh);
      fill.addColorStop(0, 'rgba(255,255,255,0.30)');
      fill.addColorStop(0.45, 'rgba(255,255,255,0.03)');
      fill.addColorStop(1, 'rgba(90,80,66,0.10)');
      ctx.beginPath();
      ctx.ellipse(cx, y, rw, rh, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(126,118,104,0.86)';
      ctx.lineWidth = 2 * unit;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, y - 0.8 * unit, rw - 2 * unit, rh - 2 * unit, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = unit;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - rw + 9 * unit, y);
      ctx.lineTo(cx + rw - 9 * unit, y);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = unit;
      ctx.stroke();
      ctx.restore();
    }
  } else if (binding === 'stitch') {
    drawStitch();
  }

  ctx.restore();
}

async function capturePage(renderPage, index, { scale, type = 'png' }) {
  const stage = document.createElement('div');
  stage.className = 'export-stage';
  stage.style.cssText = 'position:fixed;left:-12000px;top:0;width:640px;height:905px;pointer-events:none;z-index:-1;';
  const page = renderPage(index);
  page.style.width = `${PAGE_W}px`;
  page.style.height = `${PAGE_H}px`;
  page.style.transform = 'none';
  page.classList.add('is-exporting');
  stage.appendChild(page);
  document.body.appendChild(stage);

  try {
    await settleExportNode(page);
    return await captureNode(page, { scale, type, width: PAGE_W, height: PAGE_H });
  } finally {
    stage.remove();
  }
}

export async function captureSpreadTexture({ renderPage, leftIndex, rightIndex, scale = 1, capturePages = false }) {
  const width = PAGE_W * 2;
  const stage = document.createElement('div');
  stage.className = 'export-stage';
  stage.style.cssText = `position:fixed;left:-12000px;top:0;width:${width}px;height:${PAGE_H}px;pointer-events:none;z-index:-1;`;
  const spread = document.createElement('div');
  spread.style.cssText = `position:relative;width:${width}px;height:${PAGE_H}px;background:#fbf8f1;overflow:hidden;`;
  const pages = [];
  [leftIndex, rightIndex].forEach((index, i) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:absolute;top:0;left:${i * PAGE_W}px;width:${PAGE_W}px;height:${PAGE_H}px;`;
    const page = renderPage(index);
    page.style.width = `${PAGE_W}px`;
    page.style.height = `${PAGE_H}px`;
    page.style.transform = 'none';
    wrap.appendChild(page);
    spread.appendChild(wrap);
    pages.push(page);
  });
  stage.appendChild(spread);
  document.body.appendChild(stage);

  try {
    await settleExportNode(spread);
    const url = await captureNode(spread, {
      scale,
      type: 'png',
      width,
      height: PAGE_H,
      cacheBust: false,
      skipFonts: true,
      timeout: 2500,
      retry: true,
    });
    if (capturePages) {
      pages.forEach((page) => page.remove());
      return { url, pages };
    }
    return url;
  } finally {
    stage.remove();
  }
}

export async function captureElementTexture(node, { width, height, scale = 2, prepare } = {}) {
  if (!node) return null;
  const stage = document.createElement('div');
  stage.className = 'export-stage';
  stage.style.cssText = `position:fixed;left:-12000px;top:0;width:${width}px;height:${height}px;pointer-events:none;z-index:-1;`;
  const clone = node.cloneNode(true);
  clone.style.position = 'absolute';
  clone.style.left = '0';
  clone.style.top = '0';
  clone.style.margin = '0';
  clone.style.width = `${width}px`;
  clone.style.height = `${height}px`;
  clone.style.transform = 'none';
  prepare?.(clone);
  stage.appendChild(clone);
  document.body.appendChild(stage);
  try {
    await settleExportNode(clone);
    const { toPng } = await import('html-to-image');
    return await withTimeout(toPng(clone, {
      width,
      height,
      pixelRatio: scale,
      cacheBust: false,
      skipFonts: true,
      backgroundColor: 'transparent',
    }), 1800, 'CAPTURE_TIMEOUT');
  } finally {
    stage.remove();
  }
}

export async function exportPagePng({ notebook, pageIndex, renderPage, scale = 2 }) {
  const overlay = createOverlay({
    title: '正在导出这一页',
    detail: `第 ${pageIndex + 1} 页 · PNG @ ${scale}×`,
  });
  try {
    await wait(120);
    const dataUrl = await capturePage(renderPage, pageIndex, { scale, type: 'png' });
    const name = sanitizeFilename(notebook.title);
    await downloadDataUrl(dataUrl, `${name}-p${String(pageIndex + 1).padStart(2, '0')}.png`);
    overlay.setProgress(1);
    await wait(260);
    overlay.close();
    toast('这一页已轻轻取出，保存为 PNG', { tone: 'success' });
    return true;
  } catch (err) {
    console.error('[export] png failed', err);
    overlay.close();
    toast('导出 PNG 时遇到问题，请再试一次');
    return false;
  }
}

export async function exportSpreadPng({ notebook, pageIndices, renderPage, scale = 2, includeSpine = true, binding = 'rings', spineStyle = 'classic', coverColor }) {
  const indices = [...new Set(pageIndices)].filter((index) => Number.isInteger(index));
  if (!indices.length) return false;
  if (indices.length === 1) {
    return exportPagePng({ notebook, pageIndex: indices[0], renderPage, scale });
  }
  const spineNote = includeSpine && indices.length === 2 ? ' · 保留内书脊' : '';
  const overlay = createOverlay({
    title: '正在拼接跨页 PNG',
    detail: `第 ${indices.map((i) => String(i + 1).padStart(2, '0')).join('–')} 页 · 拼接为一张宽图${spineNote}`,
  });
  try {
    await wait(120);
    const images = [];
    for (let i = 0; i < indices.length; i += 1) {
      overlay.setDetail(`第 ${indices[i] + 1} 页 · 正在铺纸 ${i + 1} / ${indices.length}${spineNote}`);
      overlay.setProgress(i / indices.length * 0.85);
      const pageData = await capturePage(renderPage, indices[i], { scale, type: 'png' });
      images.push(await loadImage(pageData));
    }
    overlay.setDetail(includeSpine && indices.length === 2 ? '正在把纸页装进书脊…' : '正在把宽幅纸页卷起…');
    overlay.setProgress(0.92);
    const width = images.reduce((sum, image) => sum + image.naturalWidth, 0);
    const height = Math.max(...images.map((image) => image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fbf8f1';
    ctx.fillRect(0, 0, width, height);
    let x = 0;
    images.forEach((image) => {
      ctx.drawImage(image, x, 0);
      x += image.naturalWidth;
    });
    if (includeSpine && indices.length === 2) {
      const unit = images[0].naturalWidth / PAGE_W;
      drawSpreadSpine(ctx, width, height, unit, binding, spineStyle, coverColor);
    }
    const dataUrl = canvas.toDataURL('image/png');
    overlay.setProgress(1);
    const name = sanitizeFilename(notebook.title);
    const range = indices.map((i) => String(i + 1).padStart(2, '0')).join('-');
    await downloadDataUrl(dataUrl, `${name}-spread-p${range}.png`);
    await wait(260);
    overlay.close();
    toast(includeSpine ? '摊开的两页带着内书脊拼成了一张宽幅 PNG' : '摊开的两页已拼成一张宽幅 PNG', { tone: 'success' });
    return true;
  } catch (err) {
    console.error('[export] spread png failed', err);
    overlay.close();
    toast('拼接跨页 PNG 时遇到问题，请再试一次');
    return false;
  }
}

export async function exportNotebookPdf({ notebook, renderPage, scale = 2, from = 0, to = notebook.pages.length - 1 }) {
  const total = notebook.pages.length;
  const start = Math.max(0, Math.min(total - 1, Math.round(Number(from) || 0)));
  const end = Math.max(start, Math.min(total - 1, Math.round(Number(to) || total - 1)));
  const count = end - start + 1;
  const all = start === 0 && end === total - 1;
  const overlay = createOverlay({
    title: all ? '正在装订整本 PDF' : count === 1 ? `正在导出第 ${start + 1} 页 PDF` : '正在装订所选页 PDF',
    detail: all ? `共 ${total} 页 · 逐页铺开中` : `第 ${start + 1}–${end + 1} 页 · 共 ${count} 页`,
    cancellable: true,
  });
  const pdfName = sanitizeFilename(notebook.title);
  try {
    await wait(160);
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({
      unit: 'mm',
      format: [148, 210],
      orientation: 'portrait',
      compress: true,
    });
    pdf.setProperties({
      title: notebook.title,
      creator: '蓝花楹手帐 · Jacaranda Journal',
      subject: 'Digital journal export',
    });

    for (let i = start; i <= end; i += 1) {
      const step = i - start;
      if (overlay.cancelled) throw new Error('EXPORT_CANCELLED');
      overlay.setDetail(`第 ${i + 1} 页 · ${step + 1} / ${count} · 正在铺纸与压平`);
      overlay.setProgress(step / count);
      const dataUrl = await capturePage(renderPage, i, { scale, type: 'jpeg' });
      if (step > 0) pdf.addPage([148, 210], 'portrait');
      pdf.addImage(dataUrl, 'JPEG', 0, 0, 148, 210, undefined, 'FAST');
      await wait(20);
    }

    overlay.setDetail('正在系上书带…');
    overlay.setProgress(1);
    const filename = all
      ? `${pdfName}.pdf`
      : count === 1
        ? `${pdfName}-p${String(start + 1).padStart(2, '0')}.pdf`
        : `${pdfName}-p${String(start + 1).padStart(2, '0')}-p${String(end + 1).padStart(2, '0')}.pdf`;
    const pdfData = pdf.output('datauristring');
    await downloadDataUrl(pdfData, filename);
    await wait(320);
    overlay.close();
    toast(all
      ? `《${notebook.title}》已装订为 PDF`
      : count === 1
        ? `第 ${start + 1} 页已导出为 PDF`
        : `第 ${start + 1}–${end + 1} 页已导出为 PDF`, { tone: 'success' });
    return true;
  } catch (err) {
    overlay.close();
    if (err?.message === 'EXPORT_CANCELLED') {
      toast('已取消导出，纸页保持原样');
      return false;
    }
    console.error('[export] pdf failed', err);
    toast('导出 PDF 时遇到问题，请再试一次');
    return false;
  }
}