/**
 * ============================================================================
 * tutorial.js —— 新手引导（5 步，可跳过）
 * ----------------------------------------------------------------------------
 * 引导只做「指路」：不冻结主循环、不接管输入，玩家随时可以做别的事，
 * 步骤条件由引擎事件驱动（收获/浇水/买地/开箱/雇机器人）。
 * 指示物使用原创卡通手指素材 + 聚光描边，禁止几何占位。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { t } from '../../config/locales.js';
import { W, H, TAU } from '../art/util.js';
import * as S from '../art/scene.js';

const L = GAME_CONFIG.layout.field;

export class Guide {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.active = false;
    this.step = 0;
    this.t = 0;
    this.doneFlags = { harvest: false, water: false, buy: false, chest: false, bot: false };
    game.on((ev) => this.onEvent(ev));
  }

  start() {
    this.active = true;
    this.step = 0;
    this.t = 0;
    /* 引导期间保证有可交互对象：立刻给一个宝箱 */
    this.game.spawnChest();
    this.ui?.setGuideText(t('guideStep' + (this.step + 1)));
  }

  stop() {
    this.active = false;
    this.ui?.setGuideText(null);
  }

  onEvent(ev) {
    if (!this.active) return;
    if (ev === 'harvest') this.doneFlags.harvest = true;
    if (ev === 'water') this.doneFlags.water = true;
    if (ev === 'buyBed') this.doneFlags.buy = true;
    if (ev === 'chestOpen') this.doneFlags.chest = true;
    if (ev === 'hireBot') this.doneFlags.bot = true;
    const need = ['harvest', 'water', 'buy', 'chest', 'bot'];
    if (this.doneFlags[need[this.step]]) this.advance();
  }

  advance() {
    this.step++;
    if (this.step >= 5) {
      this.stop();
      this.ui?.toast(t('guideDone'));
      return;
    }
    this.ui?.setGuideText(t('guideStep' + (this.step + 1)));
    /* 指引要点的按钮必须先出现在屏幕上，否则手指会指向看不见的地方 */
    if (this.step === 2) this.ui?.switchTab('beds');
    if (this.step === 4) this.ui?.switchTab('bots');
  }

  /** 当前步骤的指向位置（逻辑坐标） */
  anchor() {
    const g = this.game;
    switch (this.step) {
      case 0: {
        const i = g.s.beds.findIndex((b) => b.crop && b.ripe);
        const slot = g.slots[i >= 0 ? i : 0];
        return { x: slot.x, y: slot.y - 10, r: Math.max(slot.w, 60) * 0.72 };
      }
      case 1: {
        const i = g.s.beds.findIndex((b) => b.crop && !b.ripe);
        const slot = g.slots[i >= 0 ? i : 0];
        return { x: slot.x, y: slot.y - 10, r: Math.max(slot.w, 60) * 0.72 };
      }
      case 2: {
        const el = this.ui?.root?.querySelector('[data-guide="buy-bed"]');
        const p = this.ui?.toLogical(el);
        return p ? { x: p.x, y: p.y, r: 74, dom: true } : { x: L.cx, y: L.cy + 120, r: 74 };
      }
      case 3: {
        const c = g.chests[0];
        return c ? { x: c.x, y: c.y, r: 54 } : { x: L.cx, y: L.cy - 120, r: 54 };
      }
      case 4: {
        /* 已经切到机器人页签了，手指要指「雇它」这颗按钮，而不是页签本身 */
        const el = this.ui?.root?.querySelector('[data-act="hire-bot"][data-id="drone"]')
          || this.ui?.root?.querySelector('[data-guide="tab-bots"]');
        const p = this.ui?.toLogical(el);
        return p ? { x: p.x, y: p.y, r: 60, dom: true } : { x: 900, y: 60, r: 60 };
      }
      default: return { x: L.cx, y: L.cy, r: 60 };
    }
  }

  update(dt) { if (this.active) this.t += dt; }

  draw(g, time) {
    if (!this.active) return;
    const a = this.anchor();
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 3.2);

    /* 聚光：一次奇偶填充画出「全屏压暗 + 中间挖洞」。
       不能用 destination-out：画布按 alpha:false 创建，擦除区会变成纯黑块。 */
    const rx = a.r * (1.22 + pulse * 0.06);
    const ry = a.r * (1.02 + pulse * 0.05);
    g.save();
    g.fillStyle = 'rgba(16,24,12,0.36)';
    g.beginPath();
    g.rect(0, 0, W, H);
    g.moveTo(a.x + rx, a.y);
    g.ellipse(a.x, a.y, rx, ry, 0, 0, TAU);
    g.fill('evenodd');
    g.restore();

    g.save();
    g.strokeStyle = `rgba(255,227,107,${0.55 + pulse * 0.45})`;
    g.lineWidth = 5;
    g.setLineDash([12, 9]);
    g.lineDashOffset = -this.t * 26;
    g.beginPath();
    g.ellipse(a.x, a.y, rx * 1.02, ry * 1.02, 0, 0, TAU);
    g.stroke();
    g.restore();

    /* 卡通手指 */
    S.drawHand(g, a.x + a.r * 0.55, a.y + a.r * 0.42, this.t, 0.95);
    /* 文案只在底部引导条里出现一次：画布上再画一个同样的气泡就是自我重复，
       而且画布文字跟着舞台缩放，竖屏时会糊成一团。 */
  }
}
