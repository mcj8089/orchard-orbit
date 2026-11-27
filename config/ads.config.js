/**
 * ============================================================================
 * ORCHARD ORBIT —— 广告与 SDK 配置
 * ----------------------------------------------------------------------------
 * 线上 SDK：https://pipygames.com/sdk/pipysdk.min.js
 * 本地源码：sdk/ 目录。游戏侧适配层是 src/sdk/pipysdk.js（导出 PipySDKInstance），
 *          src/sdk/gamesdk.shared.js 是平台共享 SDK 的构建产物（自动生成，勿手改）。
 * 接入真实广告渠道时只需替换 src/core/ads.js 内 showRewarded/showInterstitial
 * 的实现，游戏逻辑零改动；所有广告位、频次、渠道都在这张表里。
 * ============================================================================
 */
export const ADS_CONFIG = {
  /** 是否启用广告系统（false 时激励位静默直发奖励，便于本地调试） */
  enabled: true,

  /** SDK 加载与提供方 */
  provider: {
    sdkUrl: 'https://pipygames.com/sdk/pipysdk.min.js',
    mode: 'pipysdk',         // 'mock' | 'pipysdk' | 'adsense' | 'pangle' | 'custom'
    /* 线上走 pipysdk：加载失败/超时（loadTimeout）自动落回本地 mock，不阻塞玩家 */
    accountId: '',           // TODO: 广告账号 ID
    appId: 'orchard-orbit',  // 站点应用标识（埋点 app 字段）
    testMode: true,          // 真实接入前必须为 true
    loadTimeout: 4000,       // 线上 SDK 加载超时（超时后静默降级为 mock，不阻塞游戏）
  },

  /** 频次控制（防骚扰） */
  frequency: {
    interstitialMinGap: 180,   // 插屏最小间隔（秒）
    rewardedMinGap: 25,        // 激励视频最小间隔（秒）
    rewardedMaxPerSession: 25, // 每会话激励视频上限
    sessionAdCap: 50,          // 每会话总广告上限
  },

  /**
   * 广告位注册表
   * key => { type 类型, channel 渠道, note 展示时机, enabled 开关, perSession 单独限次 }
   */
  placements: {
    splash_interstitial:   { type: 'interstitial', channel: 'pipysdk', note: '开屏加载完成后（默认关闭，避免打断首局）', enabled: false },
    interstitial_season:     { type: 'interstitial', channel: 'pipysdk', note: '完成一次新赛季转生后（天然的广告时机，受 interstitialMinGap 限流）', enabled: true },
    reward_boost:          { type: 'rewarded',     channel: 'pipysdk', note: '双倍加速按钮：看广告直接续满 4 分钟', enabled: true, perSession: 10 },
    reward_voucher:        { type: 'rewarded',     channel: 'pipysdk', note: '种子券不足时：看广告 +1 张', enabled: true, perSession: 6 },
    reward_crystal:        { type: 'rewarded',     channel: 'pipysdk', note: ' dew 水晶不足时：看广告 +1 颗', enabled: true, perSession: 6 },
    reward_offline_double: { type: 'rewarded',     channel: 'pipysdk', note: '离线收益弹窗：看广告翻倍领取', enabled: true, perSession: 3 },
    reward_chest_now:      { type: 'rewarded',     channel: 'pipysdk', note: '立即刷新宝箱', enabled: true, perSession: 5 },
    prestige_boost:        { type: 'rewarded',     channel: 'pipysdk', note: '转生结算：看广告额外 +1 奖章', enabled: true, perSession: 2 },
    pause_banner:          { type: 'banner',       channel: 'pipysdk', note: '暂停面板底部横幅（预留）', enabled: false },
  },
};
