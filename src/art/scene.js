/**
 * ============================================================================
 * scene.js —— 场景渲染（背景 / 浮空田园台 / 地块 / 作物 / 水井 / 机器人 / 宝箱）
 * ----------------------------------------------------------------------------
 * 分层顺序：天空 → 远景云 → 浮空台投影 → 田园台 → 环道 → 地块（按 y 深度排序）
 *          → 中心水井 → 机器人 → 宝箱 → 粒子 → 引导手。
 * 素材缺位时全部有程序化降级（保证 file:// 单文件版或素材未加载完也不空白）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { CROP_BY_ID, STAGE_SPRITES } from '../../config/levels.js';
import { W, H, TAU, drawImg, drawImgBase, img, ellipse, roundRect, strokedText, noisePattern, clamp } from './util.js';
import { Assets, url } from '../core/assets.js';

const L = GAME_CONFIG.layout.field;
const TH = GAME_CONFIG.theme;

/* ------------------------------- 背景 ------------------------------- */
export function drawBackground(g, t, cam) {
  const sky = Assets.get('bg-sky.webp');
  if (sky) {
    /* 轻微视差：鼠标/触摸不影响判定，只让画面有呼吸感 */
    const px = (cam?.x || 0) * 8, py = (cam?.y || 0) * 5;
    g.drawImage(sky, -30 + px, -20 + py, W + 60, H + 40);
  } else {
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, TH.skyTop); lg.addColorStop(0.55, TH.skyMid); lg.addColorStop(1, TH.skyLow);
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
  }
  /* 顶部暖阳光晕 + 底部暗角，拉开层次 */
  const sun = g.createRadialGradient(W * 0.18, -40, 40, W * 0.18, -40, 520);
  sun.addColorStop(0, 'rgba(255,240,180,0.55)'); sun.addColorStop(1, 'rgba(255,240,180,0)');
  g.fillStyle = sun; g.fillRect(0, 0, W, H);

  drawClouds(g, t);
}

/** 缓慢横移的卡通云（程序化，永远比素材层更近，制造景深） */
function drawClouds(g, t) {
  const clouds = [
    { x: 0.12, y: 0.16, s: 1.15, v: 0.010, a: 0.72 },
    { x: 0.62, y: 0.08, s: 0.85, v: 0.014, a: 0.6 },
    { x: 0.30, y: 0.86, s: 1.35, v: 0.008, a: 0.5 },
    { x: 0.78, y: 0.72, s: 1.05, v: 0.012, a: 0.45 },
  ];
  for (const c of clouds) {
    const x = ((c.x + t * c.v) % 1.25 - 0.12) * W;
    const y = c.y * H;
    puffCloud(g, x, y, 120 * c.s, c.a);
  }
}

function puffCloud(g, x, y, r, alpha) {
  g.save();
  g.globalAlpha = alpha;
  const grad = g.createLinearGradient(x, y - r, x, y + r * 0.6);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#ffe4c4');
  g.fillStyle = grad;
  const lobes = [[-0.7, 0.1, 0.55], [-0.25, -0.25, 0.75], [0.3, -0.1, 0.65], [0.75, 0.15, 0.5]];
  g.beginPath();
  for (const [ox, oy, or] of lobes) {
    g.moveTo(x + ox * r, y + oy * r);
    g.arc(x + ox * r, y + oy * r, or * r, 0, TAU);
  }
  g.fill();
  g.restore();
}

/* ------------------------------ 田园台 ------------------------------ */
/**
 * 俯视圆盘面：优先用 assets/images/field.webp（草坪带 + 土路 + 石边全部烘焙在素材里），
 * 素材未就绪时退回程序化绘制，保证 file:// 单文件版与首帧都不空白。
 * 地块环半径按素材实测标定，见 config/game.config.js -> rings。
 */
export function drawTerrace(g, t) {
  const outer = GAME_CONFIG.layout.field.outer;
  const field = Assets.get('field.webp');
  if (field) {
    /* 悬浮投影：压在背景上，让盘面与天空拉开层次 */
    g.save();
    g.globalAlpha = 0.22;
    g.fillStyle = '#22331a';
    ellipse(g, L.cx + 6, L.cy + outer * 0.12, outer * 0.99, outer * 0.9);
    g.fill();
    g.restore();

    const s = outer / (field.naturalWidth / 2);
    const dw = field.naturalWidth * s, dh = field.naturalHeight * s;
    g.drawImage(field, L.cx - dw / 2, L.cy - dh / 2, dw, dh);
    return;
  }
  drawTerraceFallback(g, t, outer);
}

/** 程序化降级盘面：底部岩石 + 顶部草面 + 三条环道 */
function drawTerraceFallback(g, t, outer) {

  /* 台面投影（落在下方云层上，制造悬浮感） */
  g.save();
  g.globalAlpha = 0.22;
  g.fillStyle = '#2a3a1a';
  ellipse(g, L.cx, L.cy + outer * 0.62, outer * 0.82, outer * 0.2);
  g.fill();
  g.restore();

  /* 岩石底（下缘不规则） */
  g.save();
  const rock = g.createLinearGradient(0, L.cy, 0, L.cy + outer * 0.9);
  rock.addColorStop(0, '#9a6b3f'); rock.addColorStop(0.5, '#6f4626'); rock.addColorStop(1, '#4a2d16');
  g.fillStyle = rock;
  g.beginPath();
  g.ellipse(L.cx, L.cy + outer * 0.30, outer * 0.98, outer * 0.42, 0, 0, TAU);
  g.fill();
  /* 垂下的根系与碎石 */
  g.strokeStyle = 'rgba(60,38,18,0.75)';
  g.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const x = L.cx + Math.cos(a) * outer * 0.9;
    const y = L.cy + outer * 0.3 + Math.sin(a) * outer * 0.34;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * 12, y + 26 + (i % 3) * 9, x + Math.cos(a) * 4, y + 48 + (i % 4) * 12);
    g.stroke();
  }
  g.restore();

  /* 草面 */
  const face = g.createRadialGradient(L.cx - outer * 0.25, L.cy - outer * 0.3, outer * 0.15, L.cx, L.cy, outer);
  face.addColorStop(0, '#8ede5c');
  face.addColorStop(0.55, TH.grass);
  face.addColorStop(1, TH.grassDark);
  g.fillStyle = face;
  ellipse(g, L.cx, L.cy, outer, outer * 0.94);
  g.fill();

  /* 噪点纹理（避免纯色） */
  g.save();
  ellipse(g, L.cx, L.cy, outer, outer * 0.94);
  g.clip();
  g.globalAlpha = 0.16;
  g.fillStyle = noisePattern(g);
  g.fillRect(L.cx - outer, L.cy - outer, outer * 2, outer * 2);
  g.restore();

  /* 台沿：外圈石边 + 高光 */
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(74,42,18,0.55)';
  ellipse(g, L.cx, L.cy, outer, outer * 0.94); g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  ellipse(g, L.cx, L.cy - 3, outer - 4, outer * 0.92); g.stroke();

  /* 三条环道（土色路径），与地块圈层对齐 */
  GAME_CONFIG.rings.forEach((ring, i) => {
    const rw = 16 - i * 2;
    g.strokeStyle = 'rgba(150,105,60,0.55)';
    g.lineWidth = rw;
    ellipse(g, L.cx, L.cy, ring.r, ring.r * ring.squash); g.stroke();
    g.strokeStyle = 'rgba(255,236,190,0.28)';
    g.lineWidth = 3;
    ellipse(g, L.cx, L.cy - 2, ring.r, ring.r * ring.squash); g.stroke();
  });

  /* 装饰草簇 */
  g.save();
  g.globalAlpha = 0.5;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + 0.21;
    const rr = outer - 16 - (i % 3) * 7;
    const x = L.cx + Math.cos(a) * rr, y = L.cy + Math.sin(a) * rr * 0.94;
    g.strokeStyle = i % 2 ? '#4f9f2e' : '#7fd44f';
    g.lineWidth = 2;
    g.beginPath();
    for (let k = -1; k <= 1; k++) {
      g.moveTo(x + k * 3, y + 3);
      g.quadraticCurveTo(x + k * 3 + k * 2, y - 4, x + k * 4, y - 9);
    }
    g.stroke();
  }
  g.restore();
}

/* ------------------------------ 中心水井 ------------------------------ */
export function drawWell(g, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
  const R = GAME_CONFIG.layout.field.outer * 0.24;   // 盘面中央裸土圈半径（素材实测）
  /* 水面光斑 */
  g.save();
  g.globalAlpha = 0.35 + pulse * 0.25;
  const glow = g.createRadialGradient(L.cx, L.cy, 6, L.cx, L.cy, R);
  glow.addColorStop(0, '#9ff2ff'); glow.addColorStop(1, 'rgba(159,242,255,0)');
  g.fillStyle = glow;
  ellipse(g, L.cx, L.cy, R, R * 0.98); g.fill();
  g.restore();

  const sc = (R * 2) / 300;
  if (!drawImg(g, url('well.webp'), L.cx, L.cy, sc, { dy: -6 })) {
    /* 降级：同心石圈 */
    g.fillStyle = TH.stone[1];
    ellipse(g, L.cx, L.cy, 54, 48); g.fill();
    g.fillStyle = '#2fa8d8';
    ellipse(g, L.cx, L.cy, 38, 33); g.fill();
  }
}

/* ------------------------------ 地块与作物 ------------------------------ */
/**
 * 单个地块：锁定 = 石板；已种 = 土台 + 阶段贴图/作物本体 + 成熟脉冲 + 进度弧
 * @param {object} p 槽位几何 {x,y,w,h,scale}
 * @param {object} bed 引擎地块状态
 */
export function drawBed(g, p, bed, state, t, opts = {}) {
  const planted = !!bed.crop;
  const scale = p.scale * (1 + bed.pop * 0.18);
  const bob = planted && bed.ripe ? Math.sin(t * 3.4 + p.index) * 3 : 0;
  const cx = p.x, cy = p.y + bob;

  /* 落地阴影 */
  g.save();
  g.globalAlpha = 0.25;
  g.fillStyle = '#22331a';
  ellipse(g, cx, cy + p.h * 0.30, p.w * 0.44, p.h * 0.16);
  g.fill();
  g.restore();

  if (!planted) {
    /* 未开垦：石板 + 淡锁形提示 */
    if (!drawImg(g, url('bed-locked.webp'), cx, cy, scale * 0.98)) {
      g.fillStyle = TH.stone[1];
      ellipse(g, cx, cy, p.w * 0.44, p.h * 0.4); g.fill();
    }
    if (opts.selectedNext) {
      /* 下一块可种地：柔和呼吸描边，引导点击 */
      const k = 0.5 + 0.5 * Math.sin(t * 2.6);
      g.save();
      g.globalAlpha = 0.35 + k * 0.4;
      g.strokeStyle = '#ffe36b';
      g.lineWidth = 4;
      ellipse(g, cx, cy, p.w * 0.48, p.h * 0.44); g.stroke();
      g.restore();
    }
    return;
  }

  /* 土台 */
  if (!drawImg(g, url('bed-open.webp'), cx, cy, scale)) {
    g.fillStyle = TH.soil[1];
    ellipse(g, cx, cy, p.w * 0.44, p.h * 0.4); g.fill();
  }

  const crop = CROP_BY_ID[bed.crop];
  const stage = bed.stage;

  /* 成熟脉冲光 */
  if (bed.ripe) {
    const k = 0.5 + 0.5 * Math.sin(t * GAME_CONFIG.fx.ripeGlowPulse * 2 + p.index);
    g.save();
    g.globalAlpha = 0.28 + k * 0.34;
    const glow = g.createRadialGradient(cx, cy - 8, 4, cx, cy - 8, p.w * 0.62);
    glow.addColorStop(0, '#fff7c8');
    glow.addColorStop(1, 'rgba(255,247,200,0)');
    g.fillStyle = glow;
    ellipse(g, cx, cy - 6, p.w * 0.62, p.h * 0.56); g.fill();
    g.restore();
  }

  /* 作物本体 / 阶段贴图 */
  const sprite = bed.ripe ? crop.sprite : STAGE_SPRITES[Math.max(0, Math.min(3, stage))];
  const imgScale = (bed.ripe ? 0.62 : 0.42) * (p.scale / 0.40);
  const src = url(sprite);
  const sway = bed.ripe ? Math.sin(t * 2.1 + p.index * 0.7) * 0.045 : Math.sin(t * 1.3 + p.index) * 0.02;
  if (src) {
    drawImg(g, src, cx, cy - p.h * 0.14, imgScale * (1 + bed.pop * 0.25), { rot: sway });
  } else {
    /* 降级：色块 + 描边（仅素材未加载时出现） */
    g.fillStyle = crop.tint;
    g.beginPath(); g.arc(cx, cy - 12, bed.ripe ? 16 : 8, 0, TAU); g.fill();
  }

  /* 生长进度弧（成熟时不画，避免视觉噪音） */
  if (!bed.ripe) {
    const pr = bed.progress;
    g.save();
    g.translate(cx, cy + p.h * 0.30);
    g.scale(1, 0.42);
    g.strokeStyle = 'rgba(30,40,20,0.35)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, p.w * 0.34, 0, TAU); g.stroke();
    g.strokeStyle = '#8fe36a';
    g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, p.w * 0.34, -Math.PI / 2, -Math.PI / 2 + pr * TAU); g.stroke();
    g.restore();
    /* 浇水次数点（让玩家知道这块地还能浇几次） */
    const left = GAME_CONFIG.input.waterMaxPerCycle - bed.waters;
    if (left > 0 && opts.showWaterDots) {
      for (let i = 0; i < left; i++) {
        g.fillStyle = 'rgba(127,216,255,0.9)';
        g.beginPath(); g.arc(cx - 9 + i * 6, cy + p.h * 0.44, 2.4, 0, TAU); g.fill();
      }
    }
  } else {
    /* 成熟标记：头顶小星 */
    const k = 0.5 + 0.5 * Math.sin(t * 4 + p.index);
    g.save();
    g.globalAlpha = 0.6 + k * 0.4;
    if (!drawImg(g, url('icon-star.webp'),
      cx + p.w * 0.26, cy - p.h * 0.42 - k * 3, 0.16)) {
      g.fillStyle = '#ffe36b';
      g.beginPath(); g.arc(cx + p.w * 0.26, cy - p.h * 0.42, 5, 0, TAU); g.fill();
    }
    g.restore();
  }

  /* 选中作物描边（面板当前选中档的地块，帮助玩家看清「点空地会种什么」） */
  if (opts.selectedCrop && bed.crop === opts.selectedCrop) {
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 3;
    ellipse(g, cx, cy, p.w * 0.47, p.h * 0.42); g.stroke();
    g.restore();
  }
}

/* ------------------------------ 机器人 ------------------------------ */
export function drawBots(g, bots, slots, t) {
  const orbit = GAME_CONFIG.bots.orbitRadius;
  const spriteOf = { drone: 'bot-drone.webp', bee: 'bot-bee.webp', hopper: 'bot-hopper.webp' };
  bots.forEach((b, i) => {
    const ti = ['drone', 'bee', 'hopper'].indexOf(b.id);
    const base = orbit[Math.max(0, ti)] + 190;
    const a = b.angle + t * (0.35 + ti * 0.12) + (i % 5) * 0.4;
    let x = L.cx + Math.cos(a) * base;
    let y = L.cy + Math.sin(a) * base * 0.9 - 26;
    if (b.target != null && slots[b.target]) {
      /* 采到目标时落到地块上方弹跳，其余时间沿轨道巡航 */
      const s = slots[b.target];
      y = s.y - 40 - 18 * b.hop;
    }
    b.x = x; b.y = y;
    const bob = Math.sin(t * 3 + i) * GAME_CONFIG.bots.bobAmp;
    /* 影子落在草面上 */
    g.save();
    g.globalAlpha = 0.18;
    g.fillStyle = '#22331a';
    ellipse(g, x, y + 46 + bob * 0.2, 16, 6); g.fill();
    g.restore();
    const sc = 0.62 + ti * 0.06;
    if (!drawImg(g, url(spriteOf[b.id]),
      x, y + bob, sc, { rot: Math.sin(t * 2 + i) * 0.06 })) {
      g.fillStyle = '#c0c8d0';
      g.beginPath(); g.arc(x, y + bob, 12, 0, TAU); g.fill();
    }
  });
}

/* ------------------------------ 宝箱 ------------------------------ */
export function drawChests(g, chests, t) {
  for (const c of chests) {
    const bob = Math.sin(t * 2.4 + c.bob) * 5;
    const k = 0.5 + 0.5 * Math.sin(t * 3 + c.bob);
    g.save();
    g.globalAlpha = 0.3 + k * 0.35;
    const glow = g.createRadialGradient(c.x, c.y + bob, 4, c.x, c.y + bob, 54);
    glow.addColorStop(0, '#fff2b0'); glow.addColorStop(1, 'rgba(255,242,176,0)');
    g.fillStyle = glow;
    ellipse(g, c.x, c.y + bob, 54, 48); g.fill();
    g.restore();
    if (!drawImg(g, url('icon-chest.webp'),
      c.x, c.y + bob, 0.62, { rot: Math.sin(t * 1.6 + c.bob) * 0.05 })) {
      g.fillStyle = '#c98a4a';
      roundRect(g, c.x - 20, c.y - 14 + bob, 40, 28, 6); g.fill();
    }
    strokedText(g, '!', c.x + 26, c.y - 30 + bob, '900 26px "Trebuchet MS", Arial', '#ffe36b', '#4a2a12', 5);
  }
}

/* ------------------------------ 引导手 ------------------------------ */
export function drawHand(g, x, y, t, scale = 1) {
  const k = (t * 0.9) % 1;
  const dy = -Math.sin(k * TAU) * 10;
  const a = 0.75 + 0.25 * Math.sin(k * TAU * 2);
  if (!drawImg(g, url('hand.webp'), x, y + dy, 0.9 * scale, { alpha: a })) {
    g.save();
    g.globalAlpha = a;
    g.fillStyle = '#fff6df';
    g.strokeStyle = '#4a2a12';
    g.lineWidth = 4;
    g.beginPath(); g.arc(x, y + dy, 16, 0, TAU); g.fill(); g.stroke();
    g.restore();
  }
}

/* ------------------------------ 转生闪光 ------------------------------ */
export function drawFlash(g, amount) {
  if (amount <= 0) return;
  g.save();
  g.globalAlpha = clamp(amount * 0.85, 0, 1);
  g.fillStyle = '#fff4c8';
  g.fillRect(0, 0, W, H);
  g.restore();
}
