/**
 * ============================================================================
 * save.js —— 本地存档
 * ----------------------------------------------------------------------------
 * 放置游戏的核心：存档必须能跨版本演进，任何字段缺失都要能补默认值，
 * 任何读写异常（隐私模式、配额、file://）必须静默降级，绝不阻塞游戏。
 * 结构版本 SAVE_VERSION；旧版本走 migrate()，不做字段猜测。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';

const KEY = 'orchard-orbit-save-v1';
const SAVE_VERSION = 1;

/** 默认存档（转生保留项与清空项在 engine.prestige() 里处理，与此处无关） */
function defaults() {
  return {
    v: SAVE_VERSION,
    uid: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    savedAt: Date.now(),

    /** 货币 */
    coins: GAME_CONFIG.economy.startCoins,
    vouchers: 0,
    crystals: 0,
    medals: 0,

    /** 进度 */
    level: 1,
    xp: 0,
    multLevel: 0,
    lifetimeEarned: 0,        // 本季累计（转生门槛判定）
    totalEarned: 0,           // 终身累计（统计/分享）
    season: 1,
    medalsGiven: 0,           // 已按当前曲线发放的奖章数（转生结算用）

    /** 地块：按槽位记录 { crop: id|null, level: n } */
    beds: [],
    /** 作物：id => { unlocked, level, beds } */
    crops: {},
    /** 机器人：id => count */
    bots: { drone: 0, bee: 0, hopper: 0 },
    /** 奖章商店：id => level */
    medalShop: { can: 0, hive: 0, luck: 0, altar: 0 },

    /** 计时 */
    boostLeft: 0,
    chestTimer: GAME_CONFIG.chest.interval,
    playedSeconds: 0,
    harvests: 0,
    taps: 0,

    /** 设置 */
    settings: { sound: true, music: true, popups: true },
    tutorialSeen: false,
  };
}

class SaveManager {
  constructor() {
    this.data = defaults();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      this.data = this.migrate(parsed);
    } catch (e) {
      /* 隐私模式 / 存档损坏：使用默认值继续运行 */
      this.data = defaults();
    }
  }

  /** 版本迁移：浅合并 + 子对象逐项补齐，保证老存档缺字段不炸 */
  migrate(parsed) {
    const base = defaults();
    const out = Object.assign(base, parsed || {});
    out.v = SAVE_VERSION;
    for (const k of ['settings', 'bots', 'medalShop', 'crops']) {
      out[k] = Object.assign({}, base[k], (parsed && parsed[k]) || {});
    }
    for (const k of ['coins', 'vouchers', 'crystals', 'medals', 'level', 'xp', 'multLevel',
      'lifetimeEarned', 'totalEarned', 'season', 'medalsGiven', 'boostLeft', 'chestTimer',
      'playedSeconds', 'harvests', 'taps']) {
      if (typeof out[k] !== 'number' || !isFinite(out[k])) out[k] = base[k];
    }
    if (!Array.isArray(out.beds)) out.beds = [];
    return out;
  }

  save() {
    this.data.savedAt = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
      return true;
    } catch (e) {
      return false;
    }
  }

  /** 彻底清空（设置页「清空全部进度」） */
  wipe() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    this.data = defaults();
    this.save();
  }

}

export const Save = new SaveManager();
export { defaults as defaultSave, KEY as SAVE_KEY };
