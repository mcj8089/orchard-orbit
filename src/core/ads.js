/**
 * ============================================================================
 * ads.js —— 广告位调度
 * ----------------------------------------------------------------------------
 * 对上层只暴露 showRewarded(key, onReward, onFail) / showInterstitial(key)。
 * 渠道优先级：线上 pipysdk（window.PipySDK）→ 本地 mock（直发奖励）。
 * 硬性约束：广告系统任何异常都不允许影响游戏本体——
 * 全部调用包 try/catch，超时/无填充/被拦截一律走 onFail 或静默。
 * 频次控制：会话总上限、激励位单广告位上限、最小间隔。
 * ============================================================================
 */
import { ADS_CONFIG } from '../../config/ads.config.js';

class AdsManager {
  constructor() {
    this.onEvent = null;
    this._sessionCount = 0;
    this._perPlacement = {};
    this._lastInterstitial = 0;
    this._lastRewarded = 0;
    this._sdk = null;
  }

  hook(fn) { this.onEvent = fn; }
  _track(event, data) { try { this.onEvent && this.onEvent(event, data); } catch (e) {} }

  /** 注入线上/本地 SDK 实例（window.PipySDK 或适配层） */
  bind(sdk) { this._sdk = sdk || null; }

  get enabled() { return ADS_CONFIG.enabled; }
  get hasRealSdk() { return !!(this._sdk && typeof this._sdk.showRewarded === 'function'
    && ADS_CONFIG.provider.mode !== 'mock'); }

  _canShow(key) {
    const p = ADS_CONFIG.placements[key];
    if (!ADS_CONFIG.enabled || !p || !p.enabled) return false;
    if (this._sessionCount >= ADS_CONFIG.frequency.sessionAdCap) return false;
    if (p.perSession && (this._perPlacement[key] || 0) >= p.perSession) return false;
    if (p.type === 'rewarded'
      && (this._sessionCount >= ADS_CONFIG.frequency.rewardedMaxPerSession
        || Date.now() - this._lastRewarded < ADS_CONFIG.frequency.rewardedMinGap * 1000)) return false;
    return true;
  }

  /** 剩余可看次数（UI 用于把按钮置灰） */
  remaining(key) {
    const p = ADS_CONFIG.placements[key];
    if (!p || !p.enabled || !ADS_CONFIG.enabled) return 0;
    const left = p.perSession ? p.perSession - (this._perPlacement[key] || 0) : 99;
    return Math.max(0, Math.min(left, ADS_CONFIG.frequency.sessionAdCap - this._sessionCount));
  }

  /**
   * 展示激励视频
   * @param {string} key     广告位 key（ads.config.js）
   * @param {Function} onReward 奖励发放（只会被调用一次）
   * @param {Function} [onFail]  不可用/加载失败
   */
  showRewarded(key, onReward, onFail) {
    this._track('ad_request', { key, type: 'rewarded' });
    let settled = false;
    const finish = (ok, extra) => {
      if (settled) return;
      settled = true;
      if (ok) {
        this._sessionCount++;
        this._perPlacement[key] = (this._perPlacement[key] || 0) + 1;
        this._lastRewarded = Date.now();
        this._track('ad_reward', { key, ...extra });
        try { onReward(); } catch (e) { console.warn('[ads] reward cb', e); }
      } else {
        this._track('ad_fail', { key, ...extra });
        try { onFail && onFail(); } catch (e) {}
      }
    };

    if (!this._canShow(key)) { finish(false, { reason: 'freq' }); return; }

    /* 真实 SDK 通道 */
    if (this.hasRealSdk) {
      try {
        const timer = setTimeout(() => finish(false, { reason: 'timeout' }),
          ADS_CONFIG.provider.loadTimeout + 1500);
        this._sdk.showRewarded(ADS_CONFIG.placements[key], (rewarded) => {
          clearTimeout(timer);
          finish(!!rewarded, { channel: 'sdk' });
        }, () => { clearTimeout(timer); finish(false, { reason: 'closed' }); });
        return;
      } catch (e) {
        finish(false, { reason: 'sdk-error' });
        return;
      }
    }

    /* mock 通道：直接发奖（本地调试与线上 SDK 未就绪时的兜底） */
    setTimeout(() => finish(true, { mock: true }), 60);
  }

  /** 插屏（频次受控；mock 模式只记录埋点不打断玩家） */
  showInterstitial(key) {
    const now = Date.now();
    if (now - this._lastInterstitial < ADS_CONFIG.frequency.interstitialMinGap * 1000) return;
    if (!this._canShow(key)) return;
    this._lastInterstitial = now;
    this._sessionCount++;
    this._track('ad_interstitial', { key, mock: !this.hasRealSdk });
    if (this.hasRealSdk) {
      try { this._sdk.showInterstitial(ADS_CONFIG.placements[key]); } catch (e) {}
    }
  }
}

export const Ads = new AdsManager();
