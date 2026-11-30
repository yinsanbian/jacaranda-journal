import { idbGetAll, idbPut, idbDelete, STORE_ASSETS } from './db.js';
import { uid } from './utils.js';

const assets = new Map();

function revokeUrl(asset) {
  if (asset?.url) {
    try {
      URL.revokeObjectURL(asset.url);
    } catch {
      /* noop */
    }
  }
}

export async function initMedia() {
  const records = await idbGetAll(STORE_ASSETS);
  records.forEach((record) => {
    if (!record?.blob) return;
    assets.set(record.id, { ...record, url: URL.createObjectURL(record.blob) });
  });
}

export function listImageAssets() {
  return [...assets.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function getImageAsset(id) {
  return assets.get(id) || null;
}

export function imageAssetUrl(id) {
  return assets.get(id)?.url || '';
}

export async function addImageAsset(file) {
  if (!file) throw new Error('没有选择图片');
  if (!file.type.startsWith('image/')) throw new Error('请选择图片文件');
  if (file.size > 25 * 1024 * 1024) throw new Error('图片请控制在 25MB 以内');

  const url = URL.createObjectURL(file);
  let width = 0;
  let height = 0;
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    width = img.naturalWidth;
    height = img.naturalHeight;
  } catch {
    /* keep unknown dimensions */
  }

  const id = uid('img');
  const record = {
    id,
    name: file.name || '未命名图片',
    mime: file.type || 'image/png',
    blob: file,
    w: width || 1200,
    h: height || 1200,
    createdAt: Date.now(),
  };
  assets.set(id, { ...record, url });
  const saved = await idbPut(STORE_ASSETS, record);
  if (!saved) {
    assets.delete(id);
    revokeUrl({ url });
    throw new Error('图片保存失败，请重试');
  }
  window.dispatchEvent(new CustomEvent('jacaranda:assets-changed', { detail: { type: 'image-add', id } }));
  return assets.get(id);
}

export async function removeImageAsset(id) {
  const asset = assets.get(id);
  if (!asset) return false;
  assets.delete(id);
  revokeUrl(asset);
  await idbDelete(STORE_ASSETS, id);
  window.dispatchEvent(new CustomEvent('jacaranda:assets-changed', { detail: { type: 'image-remove', id } }));
  return true;
}

export function assetCount() {
  return assets.size;
}