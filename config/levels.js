/**
 * ============================================================================
 * ORCHARD ORBIT —— 关卡/成长数据表
 * ----------------------------------------------------------------------------
 * 作物（8 档，由内圈向外圈逐档铺开）、地块环布局、机器人解锁、转生曲线。
 * 全部为本作自研数值：产出/生长时长/价格三者互相咬合，
 * 任何一档改动都要同步检查 payback（回本秒数）曲线是否仍然平滑。
 *
 * 字段说明（作物）：
 *   id        内部键
 *   tier      档位（1 起）
 *   sprite    assets/images 下的成熟作物贴图
 *   base      单块地单次收获的基础产出
 *   grow      生长时长（秒）
 *   vouchers  解锁所需种子券（0 = 开局自带）
 *   firstCost 首块地的金币价（= 解锁价）
 *   tint      该档 UI 主色（面板行、飘字、粒子共用）
 * ============================================================================
 */

/** 8 档作物：基础产出约 4~5 倍递进，生长时长同步拉长，用「地块数量」换总产出 */
/* 种子券预算：一季（30 块地跑满）约发 15~20 张，所以 2~8 档合计 72 张 ≈ 4~5 季能开满。
   改这里的任何一档都要重新核对总量，否则终局作物会变成打不开的死内容。 */
export const CROPS = [
  { id: 'tomato',   tier: 1, sprite: 'crop-tomato.webp',   base: 1,     grow: 2.0, vouchers: 0,  firstCost: 12,    tint: '#ff6a4d', name: 'Ember Tomato',   nameZh: '焰纹番茄' },
  { id: 'pepper',   tier: 2, sprite: 'crop-pepper.webp',   base: 6,     grow: 3.0, vouchers: 1,  firstCost: 240,   tint: '#ffb02e', name: 'Lantern Pepper', nameZh: '灯笼甜椒' },
  { id: 'melon',    tier: 3, sprite: 'crop-melon.webp',    base: 30,    grow: 4.5, vouchers: 3,  firstCost: 2400,  tint: '#37c8d8', name: 'Moon Melon',     nameZh: '月牙甜瓜' },
  { id: 'corn',     tier: 4, sprite: 'crop-corn.webp',     base: 150,   grow: 6.0, vouchers: 6,  firstCost: 22000, tint: '#7fb2ff', name: 'Frost Corn',     nameZh: '霜穗玉米' },
  { id: 'bloom',    tier: 5, sprite: 'crop-bloom.webp',    base: 800,   grow: 8.0, vouchers: 10, firstCost: 190000, tint: '#ffc42e', name: 'Beacon Bloom',  nameZh: '灯塔向日葵' },
  { id: 'puffbeet', tier: 6, sprite: 'crop-puffbeet.webp', base: 4200,  grow: 10.0, vouchers: 13, firstCost: 1.6e6, tint: '#ffd8e6', name: 'Puff Beet',     nameZh: '云朵甜菜' },
  { id: 'ironpump', tier: 7, sprite: 'crop-ironpump.webp', base: 22000, grow: 12.0, vouchers: 17, firstCost: 1.3e7, tint: '#d99a4e', name: 'Iron Pumpkin',  nameZh: '铜甲南瓜' },
  { id: 'starberry', tier: 8, sprite: 'crop-starberry.webp', base: 115000, grow: 14.0, vouchers: 22, firstCost: 1.1e8, tint: '#a06bff', name: 'Star Berry',   nameZh: '星冕浆果' },
];

/** 档位 => 索引，方便引擎按 tier 取表 */
export const CROP_BY_ID = CROPS.reduce((m, c) => (m[c.id] = c, m), {});

/**
 * 地块环布局：内圈 6 → 中圈 10 → 外圈 14，共 30 块地。
 * slots 为该圈容纳的地块数；地块按「作物解锁顺序」连续分配槽位，
 * 因此买地时能直接看到某一档作物在环上向外扩张。
 */
export const BED_LAYOUT = [
  { ring: 0, slots: 6 },
  { ring: 1, slots: 10 },
  { ring: 2, slots: 14 },
];

export const TOTAL_BEDS = BED_LAYOUT.reduce((s, r) => s + r.slots, 0);

/**
 * 每档作物在环上的槽位上限（防止单档吃掉全部地块）。
 * 设计意图：高档作物地块少而贵，低档多而便宜，
 * 玩家要「横向铺满低档」还是「纵向解锁高档」形成取舍。
 */
export const CROP_SLOT_CAP = [8, 8, 8, 8, 8, 8, 8, 6];

/** 生长阶段贴图（0 种子 → 3 成株），成熟时切换到作物本体 sprite */
export const STAGE_SPRITES = ['stage-seed.webp', 'stage-sprout.webp', 'stage-young.webp', 'stage-bush.webp'];

/** 阶段切换的时间比例（按剩余生长进度） */
export const STAGE_STOPS = [0.22, 0.5, 0.78];

/** 里程碑：达到该等级解锁的功能（用于引导文案与面板置灰） */
export const MILESTONES = [
  { level: 2, unlock: 'bots', key: 'milestoneBots' },
  { level: 3, unlock: 'drone', key: 'milestoneDrone' },
  { level: 5, unlock: 'boost', key: 'milestoneBoost' },
  { level: 7, unlock: 'bee', key: 'milestoneBee' },
  { level: 10, unlock: 'prestige', key: 'milestonePrestige' },
  { level: 12, unlock: 'hopper', key: 'milestoneHopper' },
];

export const LEVELS = { CROPS, BED_LAYOUT, TOTAL_BEDS, CROP_SLOT_CAP, MILESTONES };
