/**
 * ============================================================================
 * render.js —— 每帧合成
 * ----------------------------------------------------------------------------
 * 只做一件事：按固定层序把场景画出来。逻辑与判定绝不在这里发生，
 * 因此掉帧或渲染异常不会影响数值与手感。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { W, H, clamp } from './util.js';
import * as S from './scene.js';
import { Assets, IMAGE_LIST } from '../core/assets.js';
import { plantedBeds } from '../game/economy.js';

export class Renderer {
  constructor(canvas, game, fx) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.game = game;
    this.fx = fx;
    this.cam = { x: 0, y: 0 };
    this.fps = 60;
    this._frames = 0;
    this._acc = 0;
  }

  /** @param {number} dt 逻辑秒（已 clamp） */
  draw(dt) {
    const g = this.g, game = this.game;
    const t = game.time;
    this._acc += dt; this._frames++;
    if (this._acc >= 0.5) { this.fps = Math.round(this._frames / this._acc); this._acc = 0; this._frames = 0; }

    /* 屏幕微震（收获大件 / 转生） */
    const sh = game.shake;
    g.save();
    if (sh > 0.05) g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);

    S.drawBackground(g, t, this.cam);
    S.drawTerrace(g, t);

    /* 地块按 y 排序，外圈自然压住内圈 */
    const order = game.slots.slice().sort((a, b) => a.y - b.y);
    const nextSlot = this._nextSlot();
    for (const slot of order) {
      const bed = game.s.beds[slot.index];
      S.drawBed(g, slot, bed, game.s, t, {
        selectedCrop: game.selectedCrop,
        selectedNext: slot.index === nextSlot,
        showWaterDots: true,
      });
    }

    S.drawWell(g, t);
    S.drawBots(g, game.bots, game.slots, t);
    S.drawChests(g, game.chests, t);
    this.fx.draw(g);

    /* 命中框调试（QA 用，默认关闭） */
    if (GAME_CONFIG.debug.showHitboxes) {
      g.save();
      g.strokeStyle = 'rgba(255,60,60,0.8)';
      g.lineWidth = 2;
      const pad = GAME_CONFIG.input.hitPad;
      for (const slot of game.slots) {
        g.beginPath();
        g.ellipse(slot.x, slot.y, (slot.w / 2) * pad, (slot.h / 2) * pad, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }

    if (game.guide && game.guide.active) game.guide.draw(g, t);

    S.drawFlash(g, game.prestigeFlash);
    g.restore();

    if (GAME_CONFIG.debug.showFps) {
      g.save();
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(8, H - 30, 120, 22);
      g.fillStyle = '#8fff9e';
      g.font = '700 15px monospace';
      g.textBaseline = 'middle';
      g.fillText(`FPS ${this.fps}  beds ${plantedBeds(game.s.beds)}`, 14, H - 19);
      g.restore();
    }
  }

  /** 下一块待种地（用于呼吸描边） */
  _nextSlot() {
    const beds = this.game.s.beds;
    for (let i = 0; i < beds.length; i++) if (!beds[i].crop) return i;
    return -1;
  }

  /** 指针视差（仅表现层） */
  setPointer(nx, ny) {
    this.cam.x = clamp(nx, -1, 1);
    this.cam.y = clamp(ny, -1, 1);
  }
}

/** 素材就绪度（开屏与降级判断共用） */
export function assetReadiness() {
  const total = IMAGE_LIST.length;
  const ok = IMAGE_LIST.filter((n) => Assets.ready(n)).length;
  return { total, ok, ratio: total ? ok / total : 1 };
}
