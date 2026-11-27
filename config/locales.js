/**
 * ============================================================================
 * ORCHARD ORBIT —— 多语言文案（英 / 中）
 * ----------------------------------------------------------------------------
 * 语言由本文件的 LOCALE_CONFIG.default 控制（默认英文），游戏内不提供切换按钮。
 * URL 参数 ?lang=zh|en 仅用于本地调试与自动化截图，不属于玩家可见入口。
 * 渲染约定：同一页面只出现一种语言，全部文案必须走 t()，禁止在代码里硬编码。
 * 占位符语法：t('key', { n: 3 }) 替换文案中的 {n}。
 * ============================================================================
 */
export const LOCALE_CONFIG = {
  /** 默认语言：'en' | 'zh' */
  default: 'en',
  /** 支持的语言列表 */
  supported: ['en', 'zh'],
  /** 允许 URL ?lang= 覆盖（调试用；上线可设为 false） */
  allowUrlOverride: true,
};

const DICT = {
  /* ---------------- 开屏 ---------------- */
  lockOnly: { en: 'This game only runs on {site}.', zh: '本作仅在 {site} 运行。' },
  lockRedirect: { en: 'Redirecting in {n}s ...', zh: '{n} 秒后跳转 ...' },
  splashSiteTip: {
    en: 'Free games, fresh every week',
    zh: '免费好游戏，每周上新',
  },
  splashLoading: { en: 'GROWING THE ORCHARD', zh: '果园正在生长' },
  splashTapToStart: { en: 'TAP TO START', zh: '点击开始' },
  splashTip1: { en: 'Water the beds to hurry the harvest', zh: '浇水能让作物更快成熟' },
  splashTip2: { en: 'Bots keep picking while you are away', zh: '机器人会在你离开时继续采摘' },
  splashTip3: { en: 'Prestige for permanent sun medals', zh: '转生可获得永久日光奖章' },
  /* 本作只有固定横屏版（不做 9:16 竖屏），竖屏手机给一条不挡操作的提示 */
  rotateHint: { en: 'Turn your phone sideways for the full orchard', zh: '把手机横过来，果园更大更好点' },
  rotateClose: { en: 'Close', zh: '关闭' },

  /* ---------------- 顶栏 HUD ---------------- */
  hudLeafTip: { en: 'Sun leaves — your harvest currency', zh: '金叶——收获货币' },
  hudVoucherTip: { en: 'Seed vouchers — unlock new crop species', zh: '种子券——解锁新作物' },
  hudCrystalTip: { en: 'Dew crystals — rare, used for boosts', zh: '露晶——稀有，用于加速与稀有升级' },
  hudMedalTip: { en: 'Sun medals — permanent prestige bonus', zh: '日光奖章——永久转生加成' },
  hudLevel: { en: 'Level', zh: '等级' },
  hudXpNext: { en: 'next', zh: '下一级' },
  hudPerMin: { en: 'per minute', zh: '每分钟' },
  hudBoostOff: { en: 'x2', zh: 'x2' },
  hudBoostOn: { en: 'x2 {t}', zh: 'x2 {t}' },
  hudMult: { en: 'x{n}', zh: 'x{n}' },
  hudChestReady: { en: 'Gift ready!', zh: '宝箱可领！' },
  hudChestWait: { en: 'Gift {t}', zh: '宝箱 {t}' },
  hudBtnHelp: { en: 'How to play', zh: '玩法说明' },
  hudBtnSettings: { en: 'Settings', zh: '设置' },
  hudBtnShare: { en: 'Share', zh: '分享' },
  hudBtnSoundOn: { en: 'Sound on', zh: '音效开' },
  hudBtnSoundOff: { en: 'Muted', zh: '静音' },

  /* ---------------- 右侧面板 ---------------- */
  tabCrops: { en: 'Crops', zh: '作物' },
  tabBeds: { en: 'Beds', zh: '地块' },
  tabBots: { en: 'Bots', zh: '机器人' },
  tabBoost: { en: 'Boost', zh: '加速' },
  tabSeason: { en: 'Season', zh: '赛季' },

  panelSummary: { en: '{n} of {max} beds planted', zh: '已种下 {n}/{max} 块地' },
  panelRingFull: { en: 'The ring is full — prestige to plant again', zh: '果环已种满——转生后可以重新铺开' },

  cropMystery: { en: 'Mystery seed', zh: '神秘种子' },
  cropMysteryDesc: { en: 'Unlock it to see what grows here', zh: '解锁后才会显示它长成什么样' },
  cropNeedVouchers: { en: 'Needs {n} seed voucher(s)', zh: '需要 {n} 张种子券' },
  cropUnlockBtn: { en: 'Unlock & plant — {cost}', zh: '解锁并种下——{cost}' },
  cropUnlockNeedVoucher: { en: 'Not enough vouchers', zh: '种子券不足' },
  cropBuyBed: { en: 'New bed — {cost}', zh: '新地块——{cost}' },
  cropUpgrade: { en: 'Upgrade to Lv {lv} — {cost}', zh: '升到 {lv} 级——{cost}' },
  cropMaxed: { en: 'Ring full for this crop', zh: '该作物地块已满' },
  cropYieldEach: { en: 'Each bed picks', zh: '每块地收获' },
  cropGrow: { en: 'Grow time', zh: '生长时间' },
  cropBeds: { en: 'Beds', zh: '地块' },
  cropRate: { en: 'Ring output', zh: '该档总产出' },
  cropLv: { en: 'Lv {n}', zh: '{n} 级' },
  cropTier: { en: 'Tier {n}', zh: '第 {n} 档' },

  bedsTitle: { en: 'Plant the next bed', zh: '种下下一块地' },
  bedsDesc: { en: 'Beds fill the ring from the inside out. Cheaper crops fill many beds; rare crops fill few but pay far more.', zh: '地块由内圈向外圈铺开。普通作物铺得多，稀有作物铺得少但单价高得多。' },
  bedsNextIs: { en: 'Next bed grows', zh: '下一块地将种' },
  bedsBuy: { en: 'Plant bed — {cost}', zh: '种下地块——{cost}' },
  bedsAutoNote: { en: 'You can also tap a locked bed on the ring to plant it.', zh: '也可以直接点击环上的空地来种下。' },

  botsTitle: { en: 'Helper bots', zh: '助手机器人' },
  botsDesc: { en: 'Bots pick ripe beds on their own — they are the only thing that earns while you are away.', zh: '机器人会自动采摘成熟地块——离线收益只来自它们。' },
  botDrone: { en: 'Water Drone', zh: '洒水无人机' },
  botBee: { en: 'Pollen Bee', zh: '授粉蜂机' },
  botHopper: { en: 'Reap Hopper', zh: '收割蚱机' },
  botDroneDesc: { en: 'Picks one bed every {rate}s', zh: '每 {rate} 秒采一块地' },
  botBeeDesc: { en: 'Picks one bed every {rate}s, prefers ripe outer rings', zh: '每 {rate} 秒采一块地，优先外圈' },
  botHopperDesc: { en: 'Picks one bed every {rate}s', zh: '每 {rate} 秒采一块地' },
  botHire: { en: 'Hire — {cost}', zh: '雇佣——{cost}' },
  botLockedUntil: { en: 'Unlocks at level {n}', zh: '{n} 级解锁' },
  botCap: { en: 'Bot cap {n} — raise Bee Hive in Season tab', zh: '机器人上限 {n}——在赛季页升级蜂群温室' },
  botOwned: { en: '{n} hired', zh: '已雇佣 {n} 台' },
  botIdle: { en: 'No bots working yet', zh: '还没有机器人在工作' },

  boostTitle: { en: 'Double time', zh: '双倍时间' },
  boostDesc: { en: 'All picks are worth twice as much while it runs.', zh: '加速期间所有收获翻倍。' },
  boostActive: { en: 'Running — {t} left', zh: '进行中——剩余 {t}' },
  boostOff: { en: 'Idle', zh: '未激活' },
  boostWatch: { en: 'Watch video for {t}', zh: '看视频获得 {t}' },
  boostCrystal: { en: 'Use {n} dew crystal', zh: '消耗 {n} 颗露晶' },
  multTitle: { en: 'Harvest multiplier', zh: '收获倍率' },
  multDesc: { en: 'Permanent. Applies to every bed on the ring.', zh: '永久生效，作用于环上每一块地。' },
  multNow: { en: 'Now x{n}', zh: '当前 x{n}' },
  multBuy: { en: 'Raise to x{n} — {cost}', zh: '提升到 x{n}——{cost}' },
  voucherTitle: { en: 'Seed vouchers', zh: '种子券' },
  voucherDesc: { en: 'Earned from gift chests and every 2 levels.', zh: '来自宝箱，以及每 2 级的等级奖励。' },
  voucherWatch: { en: 'Watch video for 1 voucher', zh: '看视频获得 1 张种子券' },
  crystalTitle: { en: 'Dew crystals', zh: '露晶' },
  crystalDesc: { en: 'Dropped by gift chests and prestige.', zh: '宝箱与转生产出。' },
  crystalWatch: { en: 'Watch video for 1 crystal', zh: '看视频获得 1 颗露晶' },
  chestNow: { en: 'Open a gift now — video', zh: '立即开一个宝箱——视频' },
  chestIn: { en: 'Next gift in {t}', zh: '下一个宝箱 {t}' },

  seasonTitle: { en: 'New season', zh: '新赛季' },
  seasonDesc: { en: 'Reset leaves, beds and crop levels. Keep unlocked species, vouchers, crystals and medals.', zh: '清空金叶、地块与作物等级。保留已解锁作物、种子券、露晶和奖章。' },
  seasonNeed: { en: 'Grow {n} leaves in total to unlock', zh: '累计收获 {n} 金叶后解锁' },
  seasonGain: { en: 'You would earn {n} sun medal(s)', zh: '本次可获得 {n} 枚日光奖章' },
  seasonGo: { en: 'Start new season', zh: '开始新赛季' },
  seasonKeep: { en: 'Kept: unlocked crops, vouchers, crystals, medals, medal upgrades', zh: '保留：已解锁作物、种子券、露晶、奖章、奖章升级' },
  seasonLose: { en: 'Reset: leaves, beds, crop levels, multiplier, level', zh: '清空：金叶、地块、作物等级、倍率、等级' },
  seasonConfirm: { en: 'Really start a new season? Your ring will be cleared.', zh: '确定开始新赛季？当前果环会被清空。' },
  seasonDone: { en: 'Season {n} begins — +{m} sun medals', zh: '第 {n} 季开始——+{m} 枚日光奖章' },
  medalOwned: { en: '{n} sun medals — +{p}% yield', zh: '{n} 枚日光奖章——产出 +{p}%' },
  medalWatch: { en: 'Watch video for +1 medal', zh: '看视频额外 +1 奖章' },
  shopTitle: { en: 'Medal shop', zh: '奖章商店' },
  shopBuy: { en: 'Buy — {n} medal(s)', zh: '购买——{n} 枚奖章' },
  shopMax: { en: 'Maxed', zh: '已满级' },
  shopLv: { en: 'Lv {n}/{max}', zh: '{n}/{max} 级' },

  /* ---------------- 离线 / 结算 / 提示 ---------------- */
  offlineTitle: { en: 'While you were away', zh: '你离开的这段时间' },
  offlineFor: { en: 'Your bots worked for {t}', zh: '机器人工作了 {t}' },
  offlineEarned: { en: 'Picked', zh: '收获' },
  offlineClaim: { en: 'Collect', zh: '领取' },
  offlineDouble: { en: 'Watch video to double', zh: '看视频翻倍' },
  offlineNone: { en: 'No bots were working — hire some!', zh: '没有机器人在工作——去雇几台吧！' },

  toastNotEnough: { en: 'Not enough leaves', zh: '金叶不够' },
  toastNoVoucher: { en: 'Not enough seed vouchers', zh: '种子券不够' },
  toastNoCrystal: { en: 'Not enough dew crystals', zh: '露晶不够' },
  toastRingFull: { en: 'This crop has no room left on the ring', zh: '果环上已经没有这档作物的位置' },
  toastChest: { en: 'Gift opened: +{v}', zh: '开箱：+{v}' },
  toastChestVoucher: { en: '+{n} voucher', zh: '+{n} 张种子券' },
  toastChestCrystal: { en: '+{n} crystal', zh: '+{n} 颗露晶' },
  toastChestLeaves: { en: '+{n} leaves', zh: '+{n} 金叶' },
  toastLevelUp: { en: 'Level {n}! Yield +{p}%', zh: '升到 {n} 级！产出 +{p}%' },
  toastUnlocked: { en: '{name} unlocked!', zh: '解锁了{name}！' },
  toastAdUnavailable: { en: 'No ad available right now', zh: '暂时没有可用广告' },
  toastSaved: { en: 'Progress saved', zh: '进度已保存' },
  toastResetDone: { en: 'Orchard cleared', zh: '果园已清空' },
  toastBotCap: { en: 'Bot cap reached — upgrade Bee Hive', zh: '已到机器人上限——去赛季页升级蜂群温室' },
  toastNoMedal: { en: 'Not enough sun medals', zh: '日光奖章不够' },
  toastPrevCrop: { en: 'Unlock {name} first', zh: '请先解锁{name}' },
  toastMaxed: { en: 'Already at max level', zh: '已经升到顶了' },

  /* ---------------- 设置 / 玩法 / 分享 ---------------- */
  setTitle: { en: 'Settings', zh: '设置' },
  setSound: { en: 'Sound effects', zh: '音效' },
  setMusic: { en: 'Music', zh: '背景音乐' },
  setTips: { en: 'Show floating numbers', zh: '显示飘字' },
  setTutorial: { en: 'Replay tutorial', zh: '重看新手引导' },
  setGo: { en: 'Play', zh: '开始' },
  setReset: { en: 'Clear all progress', zh: '清空全部进度' },
  setResetAsk: { en: 'This deletes your orchard permanently. Continue?', zh: '这会永久删除你的果园，确定继续？' },
  setClose: { en: 'Close', zh: '关闭' },
  on: { en: 'On', zh: '开' },
  off: { en: 'Off', zh: '关' },

  rulesTitle: { en: 'How to play', zh: '玩法说明' },
  rulesLine0: { en: 'Tap a glowing bed to pick its crop — the ring replants itself instantly.', zh: '点击发亮的地块即可采摘——地块会立刻重新开始生长。' },
  rulesLine1: { en: 'Tap a growing bed to water it: up to 4 waters per cycle, each cuts the remaining time.', zh: '点击生长中的地块可以浇水：每轮最多 4 次，每次削减剩余时间。' },
  rulesLine2: { en: 'Spend leaves on more beds, upgrade each crop, and use seed vouchers to open new species.', zh: '用金叶买更多地块、升级作物，用种子券解锁新品种。' },
  rulesLine3: { en: 'Hire bots so the ring keeps picking while you are away, then prestige into a new season for sun medals.', zh: '雇佣机器人在你离开后继续采摘，攒够后转生换取日光奖章。' },

  dlgPaused: { en: 'Paused', zh: '已暂停' },
  dlgResume: { en: 'Resume', zh: '继续' },
  dlgRestart: { en: 'Restart season', zh: '重开赛季' },
  dlgQuit: { en: 'Main menu', zh: '主菜单' },
  dlgSaveNote: { en: 'Progress saves automatically.', zh: '进度会自动保存。' },

  shareTitle: { en: 'Invite friends', zh: '邀请好友' },
  shareNickname: { en: 'Your name (optional)', zh: '你的昵称（可选）' },
  shareClose: { en: 'Done', zh: '完成' },
  shareCopy: { en: 'Link copied to clipboard', zh: '链接已复制到剪贴板' },
  shareCardTip: { en: '{p} has no web share — card saved, link copied. Paste it there.', zh: '{p} 不支持网页分享——已生成分享卡片并复制链接，粘贴过去即可。' },
  shareText: { en: '@{name} invites you to grow Orchard Orbit — tap the ring, hire bots, prestige for medals!', zh: '@{name} 邀请你来玩《云端果环》——点击果环采摘、雇机器人、转生拿奖章！' },
  shareTextNoName: { en: 'Come grow Orchard Orbit — a hypnotic ring farm you tap, water and prestige!', zh: '来玩《云端果环》——一座可以点、可以浇水、可以转生的环形果园！' },

  /* ---------------- 新手引导 ---------------- */
  guideStep1: { en: 'Tap the glowing bed to pick it', zh: '点击发亮的地块采摘' },
  guideStep2: { en: 'Now tap a growing bed to water it', zh: '再点一下生长中的地块浇水' },
  guideStep3: { en: 'Buy your next bed with leaves', zh: '用金叶买下一块地' },
  guideStep4: { en: 'Open a gift chest when it lands', zh: '宝箱落下时点开它' },
  guideStep5: { en: 'Hire a bot so the ring runs by itself', zh: '雇一台机器人让果环自动运转' },
  guideDone: { en: 'Your orchard is running — enjoy!', zh: '果园已经运转起来——尽情玩吧！' },
  guideSkip: { en: 'Skip', zh: '跳过' },

  /* ---------------- 杂项 ---------------- */
  miscYou: { en: 'You', zh: '你' },
  miscBest: { en: 'Best ring', zh: '最佳果环' },
  miscTotal: { en: 'Lifetime leaves', zh: '累计金叶' },
  miscSeason: { en: 'Season', zh: '赛季' },
  miscYield: { en: 'Yield bonus', zh: '产出加成' },
  miscFps: { en: 'FPS', zh: '帧率' },
};

let currentLang = LOCALE_CONFIG.default;

/** 初始化语言：URL 参数 > 配置默认值 */
export function initLocale(fromUrl) {
  const allow = LOCALE_CONFIG.allowUrlOverride;
  const wanted = allow && fromUrl ? String(fromUrl).toLowerCase().slice(0, 2) : null;
  currentLang = LOCALE_CONFIG.supported.includes(wanted) ? wanted : LOCALE_CONFIG.default;
  return currentLang;
}

export function getLang() { return currentLang; }

/** 取文案（缺失键回退英文，再回退键名，保证界面永不出现 undefined） */
export function t(key, vars) {
  const entry = DICT[key];
  let text;
  if (entry) text = entry[currentLang] ?? entry.en;
  else text = key;
  if (vars) {
    text = String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  }
  return text;
}

/** 遍历 DOM 填充 data-i18n / data-i18n-ph 文案 */
export function applyLocaleTo(root) {
  const scope = root || document;
  scope.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  scope.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  scope.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
}

export const I18N = { initLocale, getLang, t, applyLocaleTo, LOCALE_CONFIG };
