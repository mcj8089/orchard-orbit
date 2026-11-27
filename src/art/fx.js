/**
 * ============================================================================
 * fx.js —— 粒子与飘字
 * ----------------------------------------------------------------------------
 * 纯表现层：不产生任何数值，也不影响判定。所有粒子都在固定对象池里循环，
 * 避免放置游戏长时间运行后 GC 抖动。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { fmt, strokedText, drawImg, TAU, rand, easeOutCubic } from './util.js';
import { url } from '../core/assets.js';

const FX = GAME_CONFIG.fx;

class Pool {
  constructor(size, factory) {
    this.items = new Array(size).fill(0).map(factory);
    this.head = 0;
  }
  /** 取一个空位（池满则复用最老的，保证不增长） */
  take() {
    for (let i = 0; i < this.items.length; i++) {
      const idx = (this.head + i) % this.items.length;
      const it = this.items[idx];
      if (!it.alive) { this.head = (idx + 1) % this.items.length; return it; }
    }
    const it = this.items[this.head];
    this.head = (this.head + 1) % this.items.length;
    return it;
  }
  forEach(fn) { for (const it of this.items) if (it.alive) fn(it); }
  clear() { for (const it of this.items) it.alive = false; }
}

export class Fx {
  constructor() {
    this.particles = new Pool(420, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 6,
      kind: 'spark', color: '#fff', rot: 0, vrot: 0, target: null,
    }));
    this.popups = new Pool(60, () => ({ alive: false, x: 0, y: 0, text: '', life: 0, max: 1, color: '#fff', size: 26 }));
    this.rings = new Pool(24, () => ({ alive: false, x: 0, y: 0, r: 0, max: 1, life: 0, color: '#fff', lw: 4 }));
  }

  clear() { this.particles.clear(); this.popups.clear(); this.rings.clear(); }

  /* -------------------------- 生成器 -------------------------- */
  /** 收获：金叶飞向左上角货币栏 + 星尘迸开 */
  harvest(x, y, gain, tint, coinTarget) {
    const n = FX.coinParticles;
    for (let i = 0; i < n; i++) {
      const p = this.particles.take();
      p.alive = true; p.kind = 'coin';
      p.x = x + rand(-10, 10); p.y = y + rand(-6, 6);
      p.life = 0; p.max = rand(0.5, 0.75);
      p.vx = rand(-70, 70); p.vy = rand(-260, -170);
      p.size = rand(13, 19); p.rot = rand(0, TAU); p.vrot = rand(-6, 6);
      p.target = coinTarget || null;
      p.color = tint || '#ffc42e';
    }
    for (let i = 0; i < FX.sparkleParticles; i++) {
      const p = this.particles.take();
      p.alive = true; p.kind = 'spark';
      const a = rand(0, TAU), sp = rand(90, 260);
      p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 60;
      p.life = 0; p.max = rand(0.28, 0.5); p.size = rand(3, 7);
      p.color = i % 3 === 0 ? '#ffffff' : (tint || '#ffe36b');
    }
    const r = this.rings.take();
    r.alive = true; r.x = x; r.y = y; r.r = 12; r.max = 58; r.life = 0; r.color = 'rgba(255,255,255,0.85)'; r.lw = 5;
    this.popup(x, y - 26, '+' + fmt(gain), '#fff6cf');
  }

  /** 浇水：蓝 droplet 下洒 + 短促水环 */
  water(x, y) {
    for (let i = 0; i < FX.waterDrops; i++) {
      const p = this.particles.take();
      p.alive = true; p.kind = 'drop';
      p.x = x + rand(-16, 16); p.y = y - rand(10, 26);
      p.vx = rand(-24, 24); p.vy = rand(40, 120);
      p.life = 0; p.max = rand(0.3, 0.5); p.size = rand(3, 6);
      p.color = '#7fd8ff';
    }
    const r = this.rings.take();
    r.alive = true; r.x = x; r.y = y; r.r = 8; r.max = 34; r.life = 0; r.color = 'rgba(127,216,255,0.9)'; r.lw = 3;
  }

  /** 升级/解锁：向上升腾的金星柱 */
  celebrate(x, y, color = '#ffd75e', count = 26) {
    for (let i = 0; i < count; i++) {
      const p = this.particles.take();
      p.alive = true; p.kind = 'star';
      p.x = x + rand(-40, 40); p.y = y + rand(-10, 20);
      p.vx = rand(-40, 40); p.vy = rand(-320, -140);
      p.life = 0; p.max = rand(0.6, 1.1); p.size = rand(6, 14);
      p.rot = rand(0, TAU); p.vrot = rand(-4, 4);
      p.color = color;
    }
    const r = this.rings.take();
    r.alive = true; r.x = x; r.y = y; r.r = 10; r.max = 150; r.life = 0; r.color = 'rgba(255,227,107,0.8)'; r.lw = 8;
  }

  /** 转生：全屏金环 + 大量星尘 */
  prestige(x, y) {
    for (let i = 0; i < 3; i++) {
      const r = this.rings.take();
      r.alive = true; r.x = x; r.y = y; r.r = 20 + i * 30; r.max = 420; r.life = -i * 0.18;
      r.color = 'rgba(255,214,90,0.75)'; r.lw = 12 - i * 3;
    }
    this.celebrate(x, y, '#ffe36b', 60);
  }

  popup(x, y, text, color = '#ffffff', size = 26) {
    const p = this.popups.take();
    p.alive = true; p.x = x; p.y = y; p.text = text; p.life = 0;
    p.max = FX.floatDuration; p.color = color; p.size = size;
  }

  /* -------------------------- 更新 -------------------------- */
  update(dt) {
    this.particles.forEach((p) => {
      p.life += dt;
      if (p.life >= p.max) { p.alive = false; return; }
      if (p.kind === 'coin' && p.target) {
        /* 金叶飞向 HUD：前 60% 自由抛体，后 40% 插值吸附 */
        const k = p.life / p.max;
        if (k > 0.55) {
          const q = (k - 0.55) / 0.45;
          p.x += (p.target.x - p.x) * q * 0.35;
          p.y += (p.target.y - p.y) * q * 0.35;
        } else {
          p.vy += 520 * dt;
        }
      } else if (p.kind === 'drop') {
        p.vy += 900 * dt;
      } else if (p.kind === 'star') {
        p.vy += 120 * dt;
      } else {
        p.vy += 380 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    });
    this.popups.forEach((p) => {
      p.life += dt;
      if (p.life >= p.max) p.alive = false;
      p.y -= FX.popupRise * dt;
    });
    this.rings.forEach((r) => {
      r.life += dt;
      if (r.life < 0) return;
      const k = r.life / 0.55;
      if (k >= 1) { r.alive = false; return; }
      r.r = r.r + (r.max - r.r) * easeOutCubic(k) * 0.22;
    });
  }

  /* -------------------------- 绘制 -------------------------- */
  draw(g) {
    /* 扩散环 */
    this.rings.forEach((r) => {
      if (r.life < 0) return;
      const k = r.life / 0.55;
      g.save();
      g.globalAlpha = (1 - k) * 0.9;
      g.strokeStyle = r.color;
      g.lineWidth = r.lw * (1 - k * 0.5);
      g.beginPath();
      g.ellipse(r.x, r.y, r.r, r.r * 0.72, 0, 0, TAU);
      g.stroke();
      g.restore();
    });

    /* 粒子 */
    this.particles.forEach((p) => {
      const k = p.life / p.max;
      g.save();
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      if (p.kind === 'coin') {
        if (!drawImg(g, url('icon-leaf.webp'), p.x, p.y, p.size / 60, { rot: p.rot })) {
          g.fillStyle = p.color;
          g.beginPath(); g.arc(p.x, p.y, p.size / 2, 0, TAU); g.fill();
        }
      } else if (p.kind === 'drop') {
        g.fillStyle = p.color;
        g.beginPath(); g.ellipse(p.x, p.y, p.size * 0.5, p.size, 0, 0, TAU); g.fill();
      } else if (p.kind === 'star') {
        g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = p.color;
        star(g, p.size);
        g.fill();
      } else {
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, TAU); g.fill();
      }
      g.restore();
    });

    /* 飘字 */
    this.popups.forEach((p) => {
      const k = p.life / p.max;
      g.save();
      g.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
      strokedText(g, p.text, p.x, p.y,
        `900 ${p.size}px "Trebuchet MS", Arial, sans-serif`, p.color, '#4a2a12', 5);
      g.restore();
    });
  }
}

/** 五角星路径（粒子用，非角色造型） */
function star(g, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.42 : r;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}
