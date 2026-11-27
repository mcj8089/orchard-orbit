/**
 * ============================================================================
 * util.js —— 画布工具与通用数学
 * ----------------------------------------------------------------------------
 * 逻辑分辨率常量、数字缩写（1.00K / 2.34M）、时间格式、缓动、
 * 圆角路径、椭圆路径、图片缓存与绘制。所有渲染模块共用，避免各文件重复实现。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';

export const W = GAME_CONFIG.canvas.designWidth;
export const H = GAME_CONFIG.canvas.designHeight;

/* ------------------------------- 数字 ------------------------------- */
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** 游戏内统一缩写：1234 -> 1.23K，与 HUD/面板/飘字共用同一实现 */
export function fmt(n) {
  if (!isFinite(n) || n < 0) return '0';
  if (n < 1000) return n < 10 ? n.toFixed(n < 1 && n > 0 ? 2 : (n % 1 ? 1 : 0)) : String(Math.floor(n));
  let tier = Math.floor(Math.log10(n) / 3);
  if (tier >= UNITS.length) tier = UNITS.length - 1;
  const scaled = n / Math.pow(10, tier * 3);
  const digits = scaled >= 100 ? 1 : 2;
  return scaled.toFixed(digits) + UNITS[tier];
}

/** 精确整数（结算/统计用，不做缩写） */
export function fmtInt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

/** 秒 -> 1:05 / 4:59；超过 1 小时写 1h02m */
export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return `${h}h${String(m).padStart(2, '0')}m`;
  }
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/* ------------------------------- 数学 ------------------------------- */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeOutCubic = (k) => 1 - Math.pow(1 - k, 3);
export const easeOutBack = (k) => {
  const c1 = 1.7015, c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};
export const easeInOutSine = (k) => -(Math.cos(Math.PI * k) - 1) / 2;
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const TAU = Math.PI * 2;

/* ------------------------------- 路径 ------------------------------- */
export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function ellipse(g, cx, cy, rx, ry, rot) {
  g.beginPath();
  g.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU);
  g.closePath();
}

/** 带描边的填充（卡通厚描边是本作统一材质语言） */
export function fillStroke(g, fill, stroke, lw) {
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw || 3;
    g.lineJoin = 'round';
    g.stroke();
  }
}

/** 文字描边（飘字/标题用，保证在任何背景上可读） */
export function strokedText(g, text, x, y, font, fill, stroke, lw, align) {
  g.font = font;
  g.textAlign = align || 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw || 5;
    g.strokeText(text, x, y);
  }
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

/* ---------------------------- 图片缓存 ---------------------------- */
const IMG_CACHE = new Map();

/** 取（或创建）一张图；未加载完成时返回 null，调用方需自行降级绘制 */
export function img(src) {
  let el = IMG_CACHE.get(src);
  if (!el) {
    el = new Image();
    el.decoding = 'async';
    el.src = src;
    IMG_CACHE.set(src, el);
  }
  return el.complete && el.naturalWidth > 0 ? el : null;
}

export function imgReady(src) { return img(src) !== null; }

/** 以 (cx, cy) 为中心绘制图片，可缩放/翻转/透明度/旋转 */
export function drawImg(g, src, cx, cy, scale, opt = {}) {
  const el = img(src);
  if (!el) return false;
  const w = el.naturalWidth * scale, h = el.naturalHeight * scale;
  g.save();
  g.globalAlpha = opt.alpha ?? 1;
  g.translate(cx, cy);
  if (opt.rot) g.rotate(opt.rot);
  if (opt.flip) g.scale(-1, 1);
  if (opt.shadow) {
    g.shadowColor = opt.shadow;
    g.shadowBlur = opt.shadowBlur || 12;
  }
  g.drawImage(el, -w / 2, -h / 2 + (opt.dy || 0), w, h);
  g.restore();
  return true;
}

/** 底部对齐绘制（作物/机器人站在地块上，不用手算偏移） */
export function drawImgBase(g, src, cx, baseY, scale, opt = {}) {
  const el = img(src);
  if (!el) return false;
  const w = el.naturalWidth * scale, h = el.naturalHeight * scale;
  g.save();
  g.globalAlpha = opt.alpha ?? 1;
  if (opt.rot) { g.translate(cx, baseY - h / 2); g.rotate(opt.rot); g.translate(-cx, -(baseY - h / 2)); }
  if (opt.shadow) { g.shadowColor = opt.shadow; g.shadowBlur = opt.shadowBlur || 10; }
  g.drawImage(el, cx - w / 2, baseY - h + (opt.dy || 0), w, h);
  g.restore();
  return true;
}

/* --------------------------- 程序化噪点纹理 --------------------------- */
let SOIL_PATTERN = null;

/** 生成一次性的柔和噪点纹理（土壤/草地细节，避免纯色块） */
export function noisePattern(g, size = 128, alpha = 0.10) {
  if (SOIL_PATTERN) return SOIL_PATTERN;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const cg = cv.getContext('2d');
  const id = cg.createImageData(size, size);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
    id.data[i + 3] = Math.random() * 255 * alpha;
  }
  cg.putImageData(id, 0, 0);
  SOIL_PATTERN = g.createPattern(cv, 'repeat');
  return SOIL_PATTERN;
}

export const LAYOUT = GAME_CONFIG.layout;
