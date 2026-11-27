/**
 * ============================================================================
 * economy.js —— 数值单一真源
 * ----------------------------------------------------------------------------
 * 所有价格、产出、曲线只在这里算一次：面板显示的数字与真正扣款的数字必须同源，
 * 否则玩家会看到「买得起却买不了」。渲染层与 UI 层一律调用本模块，禁止各自算。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { CROPS, CROP_BY_ID, CROP_SLOT_CAP, TOTAL_BEDS } from '../../config/levels.js';

const E = GAME_CONFIG.economy;
const P = GAME_CONFIG.prestige;

/** 该作物再买一块地的价格（首块 = firstCost，即解锁价） */
export function bedCost(crop, bedsOwned) {
  return Math.ceil(crop.firstCost * Math.pow(E.bedCostGrowth, bedsOwned));
}

/** 作物升级价格（level 从 0 起，第 1 级 = base×14） */
export function cropUpCost(crop, level) {
  return Math.ceil(crop.base * E.cropUpBaseMul * Math.pow(E.cropUpGrowth, level));
}

/** 收获倍率升级价格 */
export function multCost(multLevel) {
  return Math.ceil(E.multCostBase * Math.pow(E.multCostGrowth, multLevel));
}

/** 机器人价格 */
export function botCost(type, owned) {
  return Math.ceil(type.costBase * Math.pow(GAME_CONFIG.bots.costGrowth, owned));
}

/** 等级经验曲线 */
export function xpNeed(level) {
  return Math.ceil(E.xpNeedBase * Math.pow(E.xpNeedGrowth, level - 1));
}

/** 生长时长（秒）：黄金浇水壶每级 -8%，下限 0.4s */
export function growTime(crop, medalShop) {
  const cut = 1 - 0.08 * (medalShop?.can || 0);
  return Math.max(0.4, crop.grow * cut);
}

/** 全局产出倍率（等级 + 倍率升级 + 奖章 + 日光祭坛 + 双倍加速） */
export function globalMult(state) {
  const lvl = 1 + E.levelYieldGain * (state.level - 1);
  const mult = 1 + E.multStep * state.multLevel;
  const medal = 1 + P.yieldPerMedal * state.medals;
  const altar = 1 + 0.25 * (state.medalShop.altar || 0);
  const boost = state.boostLeft > 0 ? GAME_CONFIG.boost.factor : 1;
  return lvl * mult * medal * altar * boost;
}

/** 单块地一次收获的量（不含全局倍率） */
export function bedBaseYield(crop, level) {
  return crop.base * (1 + E.cropUpGain * level);
}

/** 单块地一次收获的最终量 */
export function bedYield(crop, level, state) {
  return bedBaseYield(crop, level) * globalMult(state);
}

/** 环上已种地块数 */
export function plantedBeds(beds) {
  let n = 0;
  for (const b of beds) if (b.crop) n++;
  return n;
}

/** 该作物还能不能继续铺地（档位槽位上限 + 总槽位） */
export function canPlaceMore(cropId, state) {
  const idx = CROPS.findIndex((c) => c.id === cropId);
  if (idx < 0) return false;
  const owned = state.crops[cropId]?.beds || 0;
  return owned < CROP_SLOT_CAP[idx] && plantedBeds(state.beds) < TOTAL_BEDS;
}

/** 下一块地会落在哪个槽位 */
export function nextFreeSlot(beds) {
  for (let i = 0; i < beds.length; i++) if (!beds[i].crop) return i;
  return -1;
}

/** 当前每分钟产出（按所有地块「一轮生长的平均速率」估算，用于宝箱与离线） */
export function perMinute(state) {
  let sum = 0;
  const gm = globalMult({ ...state, boostLeft: 0 });   // 预估不含临时加速
  for (const bed of state.beds) {
    if (!bed.crop) continue;
    const crop = CROP_BY_ID[bed.crop];
    const lv = state.crops[bed.crop]?.level || 0;
    sum += (bedBaseYield(crop, lv) * gm) / growTime(crop, state.medalShop);
  }
  return sum * 60;
}

/** 自动收获总速率（块/秒） */
export function autoRate(state) {
  let r = 0;
  for (const type of GAME_CONFIG.bots.types) {
    r += (state.bots[type.id] || 0) / type.rate;
  }
  return r;
}

/** 机器人上限（基础 + 蜂群温室） */
export function botCap(state) {
  return GAME_CONFIG.bots.maxTotal + (state.medalShop.hive || 0);
}

/** 宝箱间隔（秒） */
export function chestInterval(state) {
  const cut = GAME_CONFIG.chest.intervalCutPerLevel * (state.medalShop.luck || 0);
  return Math.max(45, GAME_CONFIG.chest.interval - cut);
}

/** 第 n 季转生门槛（唯一真源：game.config.js → prestige） */
export function prestigeNeed(season) {
  return Math.ceil(P.baseRequirement * Math.pow(P.requirementGrowth, season - 1));
}

/** 本次转生可得奖章 */
export function medalsFor(lifetimeEarned, alreadyGiven) {
  const total = Math.floor(Math.sqrt(lifetimeEarned / P.medalFrom));
  return Math.max(0, total - alreadyGiven);
}

/** 奖章升级价格 */
export function medalUpgradeCost(up, level) {
  return Math.ceil(up.costBase * Math.pow(up.costGrowth, level));
}

/** 解锁某作物需要的种子券 */
export function voucherNeed(crop) { return crop.vouchers; }

/** 每档作物在环上的槽位上限（面板显示用） */
export function slotCap(cropId) {
  const idx = CROPS.findIndex((c) => c.id === cropId);
  return idx < 0 ? 0 : CROP_SLOT_CAP[idx];
}

export const Economy = {
  bedCost, cropUpCost, multCost, botCost, xpNeed, growTime, globalMult,
  bedBaseYield, bedYield, plantedBeds, canPlaceMore, nextFreeSlot, perMinute,
  autoRate, botCap, chestInterval, prestigeNeed, medalsFor, medalUpgradeCost,
  voucherNeed, slotCap,
};
