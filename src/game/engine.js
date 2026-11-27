/**
 * ============================================================================
 * engine.js —— 环形田园放置引擎
 * ----------------------------------------------------------------------------
 * 职责：状态机 + 逻辑拍 + 输入判定 + 经济动作 + 机器人 + 宝箱 + 转生 + 离线结算。
 * 设计约束：
 *  · 判定与手感固定：点击成熟地块 = 立即收获（零延迟），点击生长中 = 浇水（每轮限次），
 *    点击空地 = 种下当前选中作物；不允许任何动画阻塞输入队列。
 *  · 数值一律走 economy.js（显示与扣款同源）。
 *  · 引擎不直接操作 DOM，通过 emit 事件把「要刷新/要播音效/要出特效」交给上层。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { CROPS, CROP_BY_ID, TOTAL_BEDS, STAGE_STOPS } from '../../config/levels.js';
import * as EC from './economy.js';
import { Save } from '../core/save.js';
import { clamp, TAU, rand } from '../art/util.js';

const L = GAME_CONFIG.layout.field;
const RINGS = GAME_CONFIG.rings;

/** 逻辑状态：与存档双向映射（存档只存自有字段，ripe/progress/stage 由 getter 现算） */
class Bed {
  constructor() { this.crop = null; this.t = 0; this.grow = 0; this.waters = 0; this.pop = 0; this.ripeSince = 0; }
  /** 从存档/新建的普通对象还原成带 getter 的实例 */
  static from(o) {
    const b = new Bed();
    if (o) {
      b.crop = o.crop || null;
      b.t = Number(o.t) || 0;
      b.grow = Number(o.grow) || 0;
      b.waters = Number(o.waters) || 0;
      b.ripeSince = Number(o.ripeSince) || 0;
    }
    return b;
  }
  get planted() { return !!this.crop; }
  get ripe() { return this.planted && this.t <= 0; }
  /** 生长进度 0..1（1 = 成熟） */
  get progress() { return this.planted ? clamp(1 - this.t / Math.max(this.grow, 0.001), 0, 1) : 0; }
  /** 阶段索引 0..3（成熟后为 4 = 作物本体） */
  get stage() {
    if (!this.planted) return -1;
    if (this.ripe) return 4;
    const p = this.progress;
    for (let i = STAGE_STOPS.length - 1; i >= 0; i--) if (p >= STAGE_STOPS[i]) return i + 1;
    return 0;
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.listeners = [];
    this.phase = 'boot';        // boot | menu | play
    this.time = 0;
    this.autosave = 0;
    this.pendingOffline = null;
    this.selectedCrop = CROPS[0].id;
    this.shake = 0;
    this.prestigeFlash = 0;

    /* 运行期状态（与 Save.data 同一对象引用，改完即存） */
    this.s = Save.data;
    this._ensureShape();

    /* 几何：30 个槽位的屏幕坐标 + 尺寸 */
    this.slots = this._buildSlots();

    /* 机器人实例（与 s.bots 计数同步） */
    this.bots = [];
    this._syncBots();

    /* 宝箱队列 */
    this.chests = [];

    this._bindInput();
  }

  /* ============================ 状态整形 ============================ */
  /** 老存档/新存档统一补齐运行期字段，避免任何 undefined 参与数值运算 */
  _ensureShape() {
    const s = this.s;
    /* 存档反序列化出来的是普通对象，必须统一还原成 Bed 实例：
       ripe / progress / stage 是原型上的 getter，普通对象上读出来是 undefined，
       点击成熟地块会判成「未成熟」，收获主循环直接失效。 */
    const raw = Array.isArray(s.beds) ? s.beds : [];
    const next = [];
    for (let i = 0; i < TOTAL_BEDS; i++) next.push(Bed.from(raw[i]));
    s.beds = next;
    for (const c of CROPS) {
      if (!s.crops[c.id]) s.crops[c.id] = { unlocked: c.tier === 1, level: 0, beds: 0 };
    }
    /* 开局自带的地块 */
    const first = s.crops[CROPS[0].id];
    if (first.unlocked && first.beds === 0) {
      first.beds = GAME_CONFIG.economy.startBeds;
      for (let i = 0; i < first.beds && i < TOTAL_BEDS; i++) {
        s.beds[i].crop = CROPS[0].id;
        s.beds[i].grow = EC.growTime(CROPS[0], s.medalShop);
        s.beds[i].t = s.beds[i].grow;
      }
    }
    /* 地块计数与 beds 数组对齐（存档可能因异常不同步） */
    const recount = {};
    for (const b of s.beds) if (b.crop) recount[b.crop] = (recount[b.crop] || 0) + 1;
    for (const c of CROPS) {
      const n = recount[c.id] || 0;
      if (s.crops[c.id].beds !== n) s.crops[c.id].beds = n;
    }
    s.medalShop = Object.assign({ can: 0, hive: 0, luck: 0, altar: 0 }, s.medalShop);
    s.bots = Object.assign({ drone: 0, bee: 0, hopper: 0 }, s.bots);
    if (typeof s.chestTimer !== 'number') s.chestTimer = GAME_CONFIG.chest.interval;
  }

  /** 槽位几何：内圈 6 → 中圈 10 → 外圈 14，从正上方开始顺时针铺开 */
  _buildSlots() {
    const out = [];
    const bedImg = { w: 214, h: 220 };
    let idx = 0;
    RINGS.forEach((ring, ri) => {
      const start = -Math.PI / 2 + (ri === 1 ? Math.PI / ring.count : 0);
      for (let i = 0; i < ring.count; i++) {
        const a = start + (i / ring.count) * TAU;
        out.push({
          index: idx++,
          ring: ri,
          angle: a,
          x: L.cx + Math.cos(a) * ring.r,
          y: L.cy + Math.sin(a) * ring.r * ring.squash,
          w: bedImg.w * ring.bedScale,
          h: bedImg.h * ring.bedScale,
          scale: ring.bedScale,
        });
      }
    });
    return out;
  }

  /* ============================ 事件 ============================ */
  on(fn) { this.listeners.push(fn); }
  emit(ev, data) {
    for (const fn of this.listeners) { try { fn(ev, data, this); } catch (e) { console.warn('[engine] listener', e); } }
  }

  /* ============================ 输入判定 ============================ */
  _bindInput() {
    const cv = this.canvas;
    const handler = (ev) => {
      if (this.phase !== 'play') return;
      const pt = this._toLogical(ev);
      if (!pt) return;
      ev.preventDefault();
      this.tap(pt.x, pt.y);
    };
    cv.addEventListener('pointerdown', handler, { passive: false });
    /* 触屏禁止页面滚动/双击缩放干扰点击 */
    cv.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** 屏幕坐标 -> 逻辑坐标（画布被 CSS 等比缩放） */
  _toLogical(ev) {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: (ev.clientX - r.left) * (GAME_CONFIG.canvas.designWidth / r.width),
      y: (ev.clientY - r.top) * (GAME_CONFIG.canvas.designHeight / r.height),
    };
  }

  /** 命中测试：宝箱优先（浮在地块上），再按「离点击最近的地块」做椭圆判定 */
  hitTest(x, y) {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      if (Math.abs(x - c.x) < 46 && Math.abs(y - c.y) < 46) return { kind: 'chest', chest: c, slot: c.slot };
    }
    let best = null, bestD = Infinity;
    const pad = GAME_CONFIG.input.hitPad;
    for (const slot of this.slots) {
      const rx = (slot.w / 2) * pad, ry = (slot.h / 2) * pad;
      const dx = (x - slot.x) / rx, dy = (y - slot.y) / ry;
      const d = dx * dx + dy * dy;
      if (d <= 1 && d < bestD) { bestD = d; best = slot; }
    }
    return best ? { kind: 'bed', slot: best } : null;
  }

  /** 一次点击：立即结算，不排队、不等动画 */
  tap(x, y) {
    const hit = this.hitTest(x, y);
    if (!hit) return null;
    if (hit.kind === 'chest') { this.openChest(hit.chest); return { type: 'chest' }; }
    const bed = this.s.beds[hit.slot.index];
    if (!bed.crop) {
      const ok = this.buyBed(this.selectedCrop, hit.slot.index);
      return { type: 'empty', ok };
    }
    if (bed.ripe) {
      const gain = this.harvest(hit.slot.index, 'tap');
      return { type: 'harvest', gain };
    }
    const w = this.water(hit.slot.index);
    return { type: 'water', ...w };
  }

  /* ============================ 核心动作 ============================ */
  /** 收获：加钱、加经验、地块立即重新开始生长 */
  harvest(slotIndex, source = 'bot') {
    const bed = this.s.beds[slotIndex];
    if (!bed || !bed.crop || !bed.ripe) return 0;
    const crop = CROP_BY_ID[bed.crop];
    const st = this.s.crops[bed.crop];
    const gain = EC.bedYield(crop, st.level, this.s);
    this.s.coins += gain;
    this.s.lifetimeEarned += gain;
    this.s.totalEarned += gain;
    this.s.harvests++;
    bed.t = bed.grow = EC.growTime(crop, this.s.medalShop);
    bed.waters = 0;
    bed.ripeSince = 0;
    bed.pop = 1;                              // 表现层：地块弹一下
    this._addXp(GAME_CONFIG.economy.xpPerHarvest + (crop.tier >= 4 ? GAME_CONFIG.economy.xpTierBonus : 0));
    this.emit('harvest', { slot: slotIndex, crop: bed.crop, gain, source, x: this.slots[slotIndex].x, y: this.slots[slotIndex].y });
    if (source === 'tap') this.s.taps++;
    return gain;
  }

  /** 浇水：削减剩余时间，每轮上限 waterMaxPerCycle 次 */
  water(slotIndex) {
    const bed = this.s.beds[slotIndex];
    if (!bed || !bed.crop || bed.ripe) return { cut: 0, left: 0 };
    const cfg = GAME_CONFIG.input;
    if (bed.waters >= cfg.waterMaxPerCycle) return { cut: 0, left: bed.t, capped: true };
    const cut = Math.max(0, bed.t * cfg.waterCut);
    bed.t = Math.max(cfg.waterMinLeft, bed.t - cut);
    bed.waters++;
    this.emit('water', { slot: slotIndex, cut, x: this.slots[slotIndex].x, y: this.slots[slotIndex].y });
    return { cut, left: bed.t };
  }

  _addXp(n) {
    const s = this.s;
    s.xp += n;
    let need = EC.xpNeed(s.level);
    let up = 0;
    while (s.xp >= need) {
      s.xp -= need;
      s.level++;
      up++;
      if (s.level % GAME_CONFIG.economy.voucherEveryLevels === 0) s.vouchers++;
      need = EC.xpNeed(s.level);
    }
    if (up) this.emit('levelup', { level: s.level, gained: up });
  }

  /** 买地：扣款 -> 占用槽位 -> 立刻开始生长 */
  buyBed(cropId, slotIndex) {
    const s = this.s;
    const crop = CROP_BY_ID[cropId];
    if (!crop) return false;
    const st = s.crops[cropId];
    if (!st.unlocked) { this.emit('need', { kind: 'unlock', crop: cropId }); return false; }
    if (!EC.canPlaceMore(cropId, s)) { this.emit('need', { kind: 'full', crop: cropId }); return false; }
    const cost = EC.bedCost(crop, st.beds);
    if (s.coins < cost) { this.emit('need', { kind: 'coins', need: cost }); return false; }
    const slot = slotIndex !== undefined && !s.beds[slotIndex].crop
      ? slotIndex : EC.nextFreeSlot(s.beds);
    if (slot < 0) { this.emit('need', { kind: 'full', crop: cropId }); return false; }
    s.coins -= cost;
    const bed = s.beds[slot];
    bed.crop = cropId;
    bed.t = bed.grow = EC.growTime(crop, s.medalShop);
    bed.waters = bed.ripeSince = 0;
    bed.pop = 1;
    st.beds++;
    this.selectedCrop = cropId;
    this.emit('buyBed', { slot, crop: cropId, cost });
    return true;
  }

  /** 解锁作物：需要种子券 + 首块地金币 */
  unlockCrop(cropId) {
    const s = this.s;
    const crop = CROP_BY_ID[cropId];
    if (!crop || s.crops[cropId].unlocked) return false;
    /* 前置：必须按档位顺序解锁，保证环上铺地顺序正确 */
    const prev = CROPS[crop.tier - 2];
    if (prev && !s.crops[prev.id].unlocked) { this.emit('need', { kind: 'prevCrop', crop: prev.id }); return false; }
    if (s.vouchers < crop.vouchers) { this.emit('need', { kind: 'vouchers', need: crop.vouchers }); return false; }
    if (s.coins < crop.firstCost) { this.emit('need', { kind: 'coins', need: crop.firstCost }); return false; }
    s.vouchers -= crop.vouchers;
    s.coins -= crop.firstCost;
    s.crops[cropId].unlocked = true;
    s.crops[cropId].level = 0;
    const slot = EC.nextFreeSlot(s.beds);
    if (slot >= 0) {
      const bed = s.beds[slot];
      bed.crop = cropId;
      bed.t = bed.grow = EC.growTime(crop, s.medalShop);
      bed.waters = bed.ripeSince = 0; bed.pop = 1;
      s.crops[cropId].beds = 1;
    }
    this.selectedCrop = cropId;
    this.emit('unlock', { crop: cropId, slot });
    return true;
  }

  upgradeCrop(cropId) {
    const s = this.s;
    const crop = CROP_BY_ID[cropId];
    const st = s.crops[cropId];
    if (!crop || !st.unlocked) return false;
    const cost = EC.cropUpCost(crop, st.level);
    if (s.coins < cost) { this.emit('need', { kind: 'coins', need: cost }); return false; }
    s.coins -= cost;
    st.level++;
    this.emit('upgradeCrop', { crop: cropId, level: st.level, cost });
    return true;
  }

  buyMultiplier() {
    const s = this.s;
    const cost = EC.multCost(s.multLevel);
    if (s.coins < cost) { this.emit('need', { kind: 'coins', need: cost }); return false; }
    s.coins -= cost;
    s.multLevel++;
    this.emit('buyMult', { level: s.multLevel, cost });
    return true;
  }

  hireBot(botId) {
    const s = this.s;
    const type = GAME_CONFIG.bots.types.find((b) => b.id === botId);
    if (!type) return false;
    if (s.level < type.unlockLevel) { this.emit('need', { kind: 'botLevel', level: type.unlockLevel }); return false; }
    const total = s.bots.drone + s.bots.bee + s.bots.hopper;
    if (total >= EC.botCap(s)) { this.emit('need', { kind: 'botCap' }); return false; }
    const cost = EC.botCost(type, s.bots[botId] || 0);
    if (s.coins < cost) { this.emit('need', { kind: 'coins', need: cost }); return false; }
    s.coins -= cost;
    s.bots[botId] = (s.bots[botId] || 0) + 1;
    this._syncBots();
    this.emit('hireBot', { bot: botId, cost, count: s.bots[botId] });
    return true;
  }

  /** 机器人实例与计数同步（新增的从轨道相位起点插入） */
  _syncBots() {
    const want = [];
    GAME_CONFIG.bots.types.forEach((type, ti) => {
      const n = this.s.bots[type.id] || 0;
      for (let i = 0; i < n; i++) want.push(type.id + '_' + i);
    });
    const byKey = new Map(this.bots.map((b) => [b.key, b]));
    this.bots = want.map((key, i) => byKey.get(key) || {
      key, id: key.split('_')[0], idx: i,
      angle: rand(0, TAU), timer: rand(0.4, 1.6),
      x: L.cx, y: L.cy, target: null, hop: 0,
    });
  }

  activateBoost(fromAd) {
    const s = this.s;
    if (!fromAd) {
      if (s.crystals < GAME_CONFIG.boost.crystalCost) { this.emit('need', { kind: 'crystals', need: GAME_CONFIG.boost.crystalCost }); return false; }
      s.crystals -= GAME_CONFIG.boost.crystalCost;
    }
    s.boostLeft = GAME_CONFIG.boost.duration;
    this.emit('boost', { left: s.boostLeft, fromAd: !!fromAd });
    return true;
  }

  /* ============================ 宝箱 ============================ */
  spawnChest() {
    const s = this.s;
    if (this.chests.length >= GAME_CONFIG.chest.lifetimeCap) return;
    const planted = this.slots.filter((sl) => s.beds[sl.index].crop);
    const slot = planted.length ? planted[Math.floor(Math.random() * planted.length)] : this.slots[0];
    this.chests.push({ slot, x: slot.x + rand(-14, 14), y: slot.y - 34, born: this.time, bob: rand(0, TAU) });
    this.emit('chestSpawn', { x: slot.x, y: slot.y });
  }

  openChest(chest) {
    const s = this.s;
    const cfg = GAME_CONFIG.chest;
    const coins = Math.max(1, Math.floor(EC.perMinute(s) * cfg.coinMinutesOfIdeal));
    s.coins += coins;
    s.lifetimeEarned += coins;
    s.totalEarned += coins;
    const crystals = randInt(cfg.crystalMin, cfg.crystalMax);
    s.crystals += crystals;
    let voucher = 0;
    if (Math.random() < cfg.voucherChance) { voucher = cfg.voucherAmount; s.vouchers += voucher; }
    this.chests = this.chests.filter((c) => c !== chest);
    this.emit('chestOpen', { coins, crystals, voucher, x: chest.x, y: chest.y });
  }

  /* ============================ 转生 ============================ */
  canPrestige() { return this.s.lifetimeEarned >= EC.prestigeNeed(this.s.season); }
  prestigeGain() { return EC.medalsFor(this.s.totalEarned, this.s.medalsGiven); }

  prestige(adBonus = 0) {
    const s = this.s;
    if (!this.canPrestige()) return false;
    const gained = this.prestigeGain() + adBonus;
    s.medals += gained;
    s.medalsGiven = EC.medalsFor(s.totalEarned, 0);   // 记账：按终身产出已发放的总数
    s.season++;
    s.coins = GAME_CONFIG.economy.startCoins;
    s.level = 1; s.xp = 0; s.multLevel = 0;
    s.lifetimeEarned = 0;
    s.bots = { drone: 0, bee: 0, hopper: 0 };
    for (const c of CROPS) { s.crops[c.id].level = 0; s.crops[c.id].beds = 0; }
    for (const b of s.beds) { b.crop = null; b.t = 0; b.grow = 0; b.waters = 0; b.ripeSince = 0; }
    /* 保留已解锁作物，重新铺回开局地块 */
    s.crops[CROPS[0].id].beds = GAME_CONFIG.economy.startBeds;
    for (let i = 0; i < s.crops[CROPS[0].id].beds; i++) {
      s.beds[i].crop = CROPS[0].id;
      s.beds[i].t = s.beds[i].grow = EC.growTime(CROPS[0], s.medalShop);
    }
    this.bots = [];
    this.chests = [];
    s.chestTimer = EC.chestInterval(s);
    this.selectedCrop = CROPS[0].id;
    this.prestigeFlash = 1;
    this.shake = GAME_CONFIG.fx.shakePrestige;
    this.emit('prestige', { gained, season: s.season });
    Save.save();
    return true;
  }

  buyMedalUpgrade(id) {
    const s = this.s;
    const up = GAME_CONFIG.prestige.upgrades.find((u) => u.id === id);
    if (!up) return false;
    const lv = s.medalShop[id] || 0;
    if (lv >= up.max) { this.emit('need', { kind: 'maxed' }); return false; }
    const cost = EC.medalUpgradeCost(up, lv);
    if (s.medals < cost) { this.emit('need', { kind: 'medals', need: cost }); return false; }
    s.medals -= cost;
    s.medalShop[id] = lv + 1;
    this.emit('medalUpgrade', { id, level: s.medalShop[id], cost });
    return true;
  }

  /* ============================ 逻辑拍 ============================ */
  update(dt) {
    if (this.phase !== 'play') return;
    this.time += dt;
    const s = this.s;

    /* 生长 */
    for (let i = 0; i < s.beds.length; i++) {
      const bed = s.beds[i];
      if (bed.pop > 0) bed.pop = Math.max(0, bed.pop - dt * 4);
      if (!bed.crop) continue;
      if (bed.t > 0) { bed.t = Math.max(0, bed.t - dt); }
      else if (!bed.ripeSince) bed.ripeSince = this.time;
    }

    /* 双倍加速 */
    if (s.boostLeft > 0) {
      s.boostLeft = Math.max(0, s.boostLeft - dt);
      if (s.boostLeft === 0) this.emit('boostEnd', {});
    }

    /* 宝箱计时 */
    s.chestTimer -= dt;
    if (s.chestTimer <= 0) {
      this.spawnChest();
      s.chestTimer = EC.chestInterval(s);
    }

    /* 机器人自动收获 */
    for (const b of this.bots) {
      b.timer -= dt;
      if (b.timer <= 0) {
        const type = GAME_CONFIG.bots.types.find((t) => t.id === b.id);
        b.timer = type.rate;
        const slot = this._pickRipeFor();
        if (slot >= 0) {
          this.harvest(slot, 'bot');
          b.target = slot;
          b.hop = 1;
        }
      }
      if (b.hop > 0) b.hop = Math.max(0, b.hop - dt * 2.2);
    }

    /* 表现层：震动与转生闪光衰减 */
    this.shake = Math.max(0, this.shake - dt * 18);
    this.prestigeFlash = Math.max(0, this.prestigeFlash - dt * 0.8);

    /* 自动存档 */
    this.autosave += dt;
    if (this.autosave >= GAME_CONFIG.autosaveSeconds) { this.autosave = 0; Save.save(); }
  }

  /** 机器人取货策略：优先「熟了最久」的地块，让成熟中的地块排队而不是被反复抢 */
  _pickRipeFor() {
    const s = this.s;
    let best = -1, bestAge = -1;
    for (let i = 0; i < s.beds.length; i++) {
      const bed = s.beds[i];
      if (!bed.crop || !bed.ripe) continue;
      const age = this.time - (bed.ripeSince || this.time);
      if (age > bestAge) { bestAge = age; best = i; }
    }
    return best;
  }

  /* ============================ 离线收益 ============================ */
  /** 载入后调用：机器人按效率折算离线时长（有上限） */
  computeOffline() {
    const s = this.s;
    const elapsed = (Date.now() - (s.savedAt || Date.now())) / 1000;
    const cfg = GAME_CONFIG.offline;
    if (elapsed < cfg.minSeconds) return null;
    const planted = EC.plantedBeds(s.beds);
    if (!planted) return null;
    const rate = EC.autoRate(s);
    if (rate <= 0) return { seconds: elapsed, coins: 0, noBots: true };
    let sumY = 0, sumG = 0;
    for (const bed of s.beds) {
      if (!bed.crop) continue;
      const crop = CROP_BY_ID[bed.crop];
      sumY += EC.bedYield(crop, s.crops[bed.crop].level, { ...s, boostLeft: 0 });
      sumG += EC.growTime(crop, s.medalShop);
    }
    const avgYield = sumY / planted;
    const sustainable = planted / (sumG / planted);
    const perSec = Math.min(rate, sustainable) * avgYield * cfg.efficiency;
    const coins = Math.floor(perSec * Math.min(elapsed, cfg.capSeconds));
    return { seconds: elapsed, coins };
  }

  claimOffline(mult = 1) {
    const o = this.pendingOffline;
    if (!o || !o.coins) { this.pendingOffline = null; return 0; }
    const coins = Math.floor(o.coins * mult);
    this.s.coins += coins;
    this.s.lifetimeEarned += coins;
    this.s.totalEarned += coins;
    this.pendingOffline = null;
    this.emit('offlineClaim', { coins });
    return coins;
  }

  /* ============================ 生命周期 ============================ */
  start() { this.phase = 'play'; this.emit('phase', { phase: 'play' }); }
  pause() { this.phase = 'menu'; this.emit('phase', { phase: 'menu' }); }

  /** 调试/自动化用：直接注资 */
  grant(coins = 1e6, vouchers = 20, crystals = 20) {
    if (!GAME_CONFIG.debug.grants) return false;
    this.s.coins += coins; this.s.vouchers += vouchers; this.s.crystals += crystals;
    this.emit('refresh', {});
    return true;
  }
}

function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

export { Game, Bed };
