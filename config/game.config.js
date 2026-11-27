/**
 * ============================================================================
 * ORCHARD ORBIT —— 全局游戏配置
 * ----------------------------------------------------------------------------
 * 环形田园放置游戏的全部可调参数集中在此：画布与布局、地块环结构、点击判定、
 * 经济与数值曲线、宝箱/加速/倍率、离线收益、转生、主题色板、音频清单、调试开关。
 * 改数值只改这里 + config/levels.js，不需要触碰游戏逻辑。
 * ============================================================================
 */
export const GAME_CONFIG = {

  /** 游戏标识与站点（分享 / OG / 域名锁 / SDK 埋点共用） */
  meta: {
    id: 'orchard-orbit',
    title: 'Orchard Orbit',
    titleZh: '云端果环',
    tagline: 'Tap the ring, grow the orchard, let the little bots keep it running.',
    site: 'pipygames.com',
    siteUrl: 'https://pipygames.com',   // 分享/OG 用的站点链接（沿用本套游戏族约定）
    version: '1.0.0',
  },

  /** 画布：1280x720 固定横屏（16:9），等比缩放居中，禁止竖屏 */
  canvas: {
    designWidth: 1280,
    designHeight: 720,
    maxPixelRatio: 2,
    fps: 60,
  },

  /**
   * 开屏预加载保护：慢网络 / 解码卡住时，超过该时间直接放行进入对局
   * （缺图有程序化降级绘制，缺音有静默降级，都不该把玩家锁在开屏）
   */
  boot: {
    preloadTimeoutMs: 15000,
  },

  /**
   * 布局（逻辑像素，与 1280x720 画布一一对应）
   * field：环形田园可点区域（outer = field.webp 盘面外缘半径）；
   * panel：右侧商店面板（DOM 层，宽度需与 styles.css 同步）
   */
  layout: {
    field: { cx: 380, cy: 392, outer: 330 },
    panel: { x: 772, y: 14, w: 494, h: 692 },
    hudChips: { x: 16, y: 12 },
  },

  /**
   * 环形地块结构：三圈种植台，按解锁顺序由内向外排布。
   * r / squash / bedScale 按 assets/images/field.webp 实测的三条草坪带标定
   * （盘面归一化半径 0.355 / 0.595 / 0.835，带宽 0.21 / 0.17 / 0.21），
   * 改这几个数会让地块压到土路上，必须同步重标素材。
   */
  rings: [
    { r: 115, count: 6, bedScale: 0.32, squash: 0.98 },
    { r: 193, count: 10, bedScale: 0.26, squash: 0.98 },
    { r: 271, count: 14, bedScale: 0.32, squash: 0.98 },
  ],

  /**
   * 点击判定与手感（核心，禁止随意改动）
   * · 命中：以地块中心为原点的椭圆半径判定（bedScale 决定半径），零延迟响应
   * · 成熟地块：点击立即结算并重新开始生长
   * · 生长中地块：点击 = 浇水，削减剩余时间（有每轮上限，防止连点秒杀整个周期）
   */
  input: {
    hitPad: 1.12,            // 命中椭圆放大系数（触屏友好）
    waterCut: 0.12,          // 单次浇水削减剩余时间比例
    waterMaxPerCycle: 4,     // 每轮生长最多浇水次数
    waterMinLeft: 0.15,      // 浇水后剩余时间下限（秒）
    tapCooldown: 0.06,       // 同地块连点最小间隔（秒），防抖但不吃点击
  },

  /** 经济曲线：地块价格、作物升级、倍率、经验 */
  economy: {
    startCoins: 25,
    startBeds: 1,
    bedCostGrowth: 1.30,       // 同作物每多一块地的价格倍率
    bedCostBaseMul: 12,        // 首块地价格 = 作物基础产出 × 此系数
    cropUpBaseMul: 14,         // 作物升级首级价格 = 基础产出 × 此系数
    cropUpGrowth: 1.34,
    cropUpGain: 0.25,          // 每级 +25% 该作物产出
    multCostBase: 60,
    multCostGrowth: 3.1,
    multStep: 1,               // 每次倍率 +1（显示为 x2 / x3 …）
    xpPerHarvest: 1,
    xpTierBonus: 3,            // 第 4 档及以上作物每次收获额外经验
    /*
     * 经验曲线不能比「一季的收获次数」更陡：
     * 每季收获量基本恒定（30 块地 × 生长时长决定），1.28 时季末只到 21 级 ≈ 10 张券，
     * 而 2~8 档共需 84 张，等于最后两档作物永远打不开（实测 40 分钟才到第 6 档）。
     */
    xpNeedBase: 40,
    xpNeedGrowth: 1.20,
    levelYieldGain: 0.07,      // 每级 +7% 全局产出
    voucherEveryLevels: 2,     // 每 2 级补发 1 张种子券
  },

  /** 助手机器人：自动收获（离线收益的唯一来源） */
  bots: {
    costGrowth: 1.55,
    maxTotal: 24,
    types: [
      { id: 'drone', count: 0, rate: 1.5, costBase: 900, unlockLevel: 3, sprite: 'bot-drone.webp' },
      { id: 'bee', count: 0, rate: 1.05, costBase: 14000, unlockLevel: 7, sprite: 'bot-bee.webp' },
      { id: 'hopper', count: 0, rate: 0.65, costBase: 220000, unlockLevel: 12, sprite: 'bot-hopper.webp' },
    ],
    orbitRadius: [78, 96, 114],   // 三类机器人在田园外围的悬浮轨道半径
    bobAmp: 6,
  },

  /** 宝箱（定时刷新在随机地块上） */
  chest: {
    interval: 300,           // 秒
    intervalCutPerLevel: 6,  // 每转生「幸运宝箱」等级削减秒数
    lifetimeCap: 4,          // 单局最多堆积几个未领取的宝箱
    crystalMin: 1,
    crystalMax: 3,
    voucherChance: 0.45,
    voucherAmount: 1,
    coinMinutesOfIdeal: 1.5, // 金币奖励 = 理想每分钟产出 × 此倍数（约 1.5 分钟产量）
  },

  /** 双倍加速 */
  boost: {
    duration: 240,
    factor: 2,
    crystalCost: 1,
    adPlacement: 'reward_boost',
  },

  /** 离线收益：只有助手机器人会计入（手动点击不折算） */
  offline: {
    minSeconds: 60,
    capSeconds: 2 * 3600,
    efficiency: 0.55,        // 离线时机器人效率
    adDoublePlacement: 'reward_offline_double',
  },

  /** 转生（新赛季） */
  prestige: {
    /*
     * 门槛 = baseRequirement × requirementGrowth^(赛季-1)。
     * 倍率曾设 12：第 4 季要 17.3 亿产出，实测完美操作 40 分钟只有 2.1 亿，
     * 终局内容（7~8 档作物、祭坛满级）在门槛曲线上直接不可达；6 让「下一季」始终在几小时内。
     * 转生的驱动力应该来自奖章商店买不完，而不是数字大到人弃坑。
     */
    baseRequirement: 1e6,
    requirementGrowth: 6,
    /**
     * 奖章 = floor(sqrt(累计产出 / medalFrom)) - 已发放。
     * 这里必须满足一个硬约束：首次转生（门槛 1e6）至少拿到最便宜一件升级的价钱（2 枚）。
     * 曾设 1e6 → 首转只给 1 枚，买不动商店里任何东西，转生等于纯亏，玩家当场弃坑。
     */
    medalFrom: 1.1e5,
    yieldPerMedal: 0.05,
    upgrades: [
      { id: 'can', name: 'Golden Watering Can', nameZh: '黄金浇水壶', costBase: 2, costGrowth: 2, max: 5, desc: '-8% grow time per level', descZh: '每级缩短 8% 生长时间' },
      { id: 'hive', name: 'Bee Hive', nameZh: '蜂群温室', costBase: 4, costGrowth: 2, max: 4, desc: '+1 bot cap per level', descZh: '每级 +1 机器人上限' },
      { id: 'luck', name: 'Lucky Chest', nameZh: '幸运宝箱', costBase: 3, costGrowth: 2, max: 6, desc: '-6s chest interval per level', descZh: '每级宝箱间隔 -6 秒' },
      { id: 'altar', name: 'Sun Altar', nameZh: '日光祭坛', costBase: 6, costGrowth: 2, max: 8, desc: '+25% yield per level', descZh: '每级 +25% 产出' },
    ],
  },

  /** 表现层强度（纯表现，不影响判定与数值） */
  fx: {
    coinParticles: 7,
    sparkleParticles: 10,
    waterDrops: 6,
    popupRise: 54,
    ripeGlowPulse: 1.6,
    shakeHarvest: 2.2,
    shakePrestige: 7,
    floatDuration: 0.95,
  },

  /** 明亮糖果卡通色板 */
  theme: {
    skyTop: '#7fd6ff',
    skyMid: '#bff0ff',
    skyLow: '#ffe6b8',
    grass: '#6ecb45',
    grassDark: '#4fa531',
    soil: ['#a4693a', '#7d4c24', '#5b3517'],
    stone: ['#e8e2d2', '#c3b9a4', '#8f8571'],
    wood: ['#c98a4a', '#a4682f', '#7a4a1e'],
    panel: '#fff4dc',
    panelEdge: '#c98a4a',
    ink: '#4a2a12',
    gold: '#ffc42e',
    accentRed: '#ff6a4d',
    accentTeal: '#37c8d8',
    accentViolet: '#8f5cf0',
    accentGreen: '#5fc94a',
    good: '#3fbf5a',
    bad: '#d9534f',
  },

  /** 音频清单：文件名 => {vol, loop, music}（全部程序化原创合成） */
  audio: {
    ui_click:   { vol: 0.55 },
    ui_hover:   { vol: 0.25 },
    ui_back:    { vol: 0.5 },
    ui_error:   { vol: 0.55 },
    harvest_small: { vol: 0.8 },
    harvest_big:   { vol: 0.9 },
    water:         { vol: 0.5 },
    plant:         { vol: 0.6 },
    unlock:        { vol: 0.8 },
    upgrade:       { vol: 0.8 },
    levelup:       { vol: 0.9 },
    bot_start:     { vol: 0.7 },
    chest_appear:  { vol: 0.7 },
    chest_open:    { vol: 0.95 },
    boost_on:      { vol: 0.85 },
    prestige:      { vol: 1.0 },
    coin_pickup:   { vol: 0.6 },
    buy_ok:        { vol: 0.7 },
    buy_fail:      { vol: 0.6 },
    tick:          { vol: 0.4 },
    share_pop:     { vol: 0.7 },
    copy:          { vol: 0.6 },
    bgm_menu:   { music: true, vol: 0.38, loop: true },
    bgm_play:   { music: true, vol: 0.4, loop: true },
  },

  /** 自动存档间隔（秒） */
  autosaveSeconds: 15,

  /** 调试开关 */
  debug: {
    skipSplash: false,
    showFps: false,
    showHitboxes: false,
    /** 作弊注资（game.grant）：交付版必须为 false，测试脚本请直接写存档字段 */
    grants: false,
  },
};
