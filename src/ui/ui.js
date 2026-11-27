/**
 * ============================================================================
 * ui.js —— DOM 层（HUD / 右侧五页商店面板 / 弹框 / 引导条 / Toast）
 * ----------------------------------------------------------------------------
 * 约定：
 *  · 所有数字一律来自 economy.js，与引擎真正扣款同源，绝不在 UI 里重复算价。
 *  · 画布负责果园与点击，DOM 负责面板；DOM 层整体 pointer-events:none，
 *    只有面板、按钮、弹框重新开启，保证不会有一层透明膜吃掉果园上的点击。
 *  · 事件全部走委托（data-act + data-id），面板重建不会丢监听。
 *  · 文案 100% 走 t()，同一页面只渲染一种语言。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { CROPS, CROP_BY_ID, TOTAL_BEDS } from '../../config/levels.js';
import { t, getLang } from '../../config/locales.js';
import { Save } from '../core/save.js';
import { Audio2 } from '../core/audio.js';
import { Ads } from '../core/ads.js';
import { Share, PLATFORMS, ICON_PATHS } from '../core/share.js';
import { url } from '../core/assets.js';
import * as EC from '../game/economy.js';
import { W, fmt, fmtTime, clamp } from '../art/util.js';

const P = GAME_CONFIG.layout.panel;

const TABS = [
  { id: 'crops', key: 'tabCrops', icon: 'icon-leaf' },
  { id: 'beds', key: 'tabBeds', icon: 'icon-pot' },
  { id: 'bots', key: 'tabBots', icon: 'bot-drone' },
  { id: 'boost', key: 'tabBoost', icon: 'icon-star' },
  { id: 'season', key: 'tabSeason', icon: 'icon-medal' },
];

/** 作物名（跟随当前语言，禁止中英混排） */
function cropName(crop) {
  return getLang() === 'zh' ? (crop.nameZh || crop.name) : crop.name;
}

/** 面板里的图标：统一走 assets.js 的 url()，单文件版可替换为 data URI */
function icon(name, cls) {
  return `<img class="${cls || 'ic'}" src="${url(name)}.webp" alt="">`;
}

/** 配置里的 sprite 字段带扩展名，取基名复用 icon() */
const base = (f) => f.replace(/\.webp$/, '');

class UI {
  constructor(game) {
    this.game = game;
    this.tab = 'crops';
    this.root = document.getElementById('ui-root');
    this._acc = 0;
    this._sig = '';
    this._toastTimer = 0;
    this._medalAdBonus = 0;

    this._buildShell();
    this._buildDialogs();
    this._wire();
    this._wireSettings();
    this.switchTab('crops', true);
    this.refresh();

    game.on((ev, d) => this._onEvent(ev, d));
  }

  /* ============================ 骨架 ============================ */
  _buildShell() {
    const chip = (id, ic, tip) => `
      <div class="chip" id="chip-${id}" title="${t(tip)}">${icon('icon-' + ic)}<b id="v-${id}">0</b></div>`;

    this.root.innerHTML = `
      <div class="hud">
        <div class="chips">
          ${chip('coins', 'leaf', 'hudLeafTip')}
          ${chip('vouchers', 'voucher', 'hudVoucherTip')}
          ${chip('crystals', 'crystal', 'hudCrystalTip')}
          ${chip('medals', 'medal', 'hudMedalTip')}
        </div>
        <div class="meta">
          <span class="lv-badge">${icon('icon-star')}<b id="v-level">1</b></span>
          <div class="xp"><i id="xp-fill"></i></div>
          <span class="rate"><b id="v-rate">0</b></span>
        </div>
        <div class="badges">
          <button class="badge" id="b-mult" data-act="goto-boost"></button>
          <button class="badge" id="b-boost" data-act="goto-boost"></button>
          <button class="badge" id="b-chest" data-act="goto-boost"></button>
        </div>
      </div>

      <div class="hud-btns">
        <button class="ibtn" data-act="open-rules" title="${t('hudBtnHelp')}">${icon('icon-chest')}</button>
        <button class="ibtn" data-act="open-settings" title="${t('hudBtnSettings')}">${icon('icon-gear')}</button>
        <button class="ibtn" data-act="open-share" title="${t('hudBtnShare')}">${icon('marker')}</button>
        <button class="ibtn" id="btn-sound" data-act="toggle-sound">
          <svg viewBox="0 0 24 24"><path id="sp-sound" d=""/></svg>
        </button>
      </div>

      <div class="panel" style="left:${P.x}px;top:${P.y}px;width:${P.w}px;height:${P.h}px">
        <div class="tabs">
          ${TABS.map((tb) => `<button class="tab" id="tab-${tb.id}" data-act="tab" data-id="${tb.id}"
             data-guide="tab-${tb.id}">${icon(tb.icon)}<span>${t(tb.key)}</span></button>`).join('')}
        </div>
        <div class="panel-body" id="panel-body"></div>
      </div>

      <div class="guide-bar" id="guide-bar" style="display:none">
        <span id="guide-step"></span><b id="guide-text"></b>
        <button class="btn tiny" data-act="guide-skip">${t('guideSkip')}</button>
      </div>

      <div class="toast" id="toast"></div>
    `;

    this.body = this.root.querySelector('#panel-body');
  }

  _buildDialogs() {
    const wrap = (id, inner, noscrim) => `
      <div class="dlg" id="dlg-${id}"${noscrim ? ' data-noscrim="1"' : ''}>
        <div class="dlg-panel">${inner}</div>
      </div>`;

    const rules = `
      <div class="dlg-title">${t('rulesTitle')}</div>
      <div class="dlg-body rules">${['rulesLine0', 'rulesLine1', 'rulesLine2', 'rulesLine3']
        .map((k) => `<p>${t(k)}</p>`).join('')}</div>
      <div class="dlg-btns"><button class="btn primary" data-act="close">${t('setClose')}</button></div>`;

    const settings = `
      <div class="dlg-title">${t('setTitle')}</div>
      <div class="set-rows">
        <div class="set-row"><span>${t('setSound')}</span><button class="switch" id="sw-sound"><i></i></button></div>
        <div class="set-row"><span>${t('setMusic')}</span><button class="switch" id="sw-music"><i></i></button></div>
        <div class="set-row"><span>${t('setTips')}</span><button class="switch" id="sw-popups"><i></i></button></div>
        <div class="set-row"><span>${t('setTutorial')}</span>
          <button class="btn green" data-act="replay-tutorial">${t('setGo')}</button></div>
        <div class="set-row"><span>${t('setReset')}</span>
          <button class="btn danger" data-act="reset-ask">${t('setClose')}</button></div>
      </div>
      <p class="dlg-note">${t('dlgSaveNote')}</p>
      <div class="dlg-btns"><button class="btn" data-act="close">${t('setClose')}</button></div>`;

    const share = `
      <div class="dlg-title">${t('shareTitle')}</div>
      <input class="nick" id="sh-nick" maxlength="20" placeholder="${t('shareNickname')}">
      <div class="plats">
        ${PLATFORMS.map((p) => `<button class="plat" data-act="share" data-id="${p.id}" style="--pc:${p.color}">
            <svg viewBox="0 0 24 24"><path d="${ICON_PATHS[p.id]}"/></svg><span>${p.name}</span>
          </button>`).join('')}
      </div>
      <div class="dlg-btns"><button class="btn" data-act="close">${t('shareClose')}</button></div>`;

    const offline = `
      <div class="dlg-title">${t('offlineTitle')}</div>
      <p class="dlg-sub" id="of-for"></p>
      <div class="of-sum"><span>${t('offlineEarned')}</span>${icon('icon-leaf')}<b id="of-coins">0</b></div>
      <p class="dlg-note" id="of-note"></p>
      <div class="dlg-btns">
        <button class="btn green" data-act="offline-double">${t('offlineDouble')}</button>
        <button class="btn primary" data-act="offline-claim">${t('offlineClaim')}</button>
      </div>`;

    const season = `
      <div class="dlg-title">${t('seasonTitle')}</div>
      <p class="dlg-sub" id="sp-text"></p>
      <ul class="dlg-list"><li>${t('seasonKeep')}</li><li>${t('seasonLose')}</li></ul>
      <div class="dlg-btns">
        <button class="btn" data-act="close">${t('dlgQuit')}</button>
        <button class="btn green" data-act="season-ad" id="btn-season-ad">${t('medalWatch')}</button>
        <button class="btn danger" data-act="season-go">${t('seasonGo')}</button>
      </div>`;

    const reset = `
      <div class="dlg-title">${t('setReset')}</div>
      <p class="dlg-sub">${t('setResetAsk')}</p>
      <div class="dlg-btns">
        <button class="btn" data-act="close">${t('setClose')}</button>
        <button class="btn danger" data-act="reset-go">${t('setReset')}</button>
      </div>`;

    this.root.insertAdjacentHTML('beforeend',
      '<div class="scrim" id="scrim"></div>'
      + wrap('rules', rules) + wrap('settings', settings) + wrap('share', share)
      + wrap('offline', offline, true) + wrap('season', season, true) + wrap('reset', reset, true));
    this._syncSoundIcon();
  }

  /* ============================ 事件接线 ============================ */
  _wire() {
    this.root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled) return;
      Audio2.play('ui_click');
      this._act(el.dataset.act, el.dataset.id);
    });
    this.root.querySelector('#scrim').addEventListener('click', () => {
      const open = this.root.querySelector('.dlg.show');
      if (open && open.dataset.noscrim) return;
      this.closeDialogs();
      Audio2.play('ui_back');
    });
  }

  _act(act, id) {
    const g = this.game, s = g.s;
    switch (act) {
      case 'tab': this.switchTab(id); break;
      case 'goto-boost': this.switchTab('boost'); break;

      case 'select-crop': if (s.crops[id].unlocked) { g.selectedCrop = id; this.refresh(); } break;
      case 'unlock-crop': g.unlockCrop(id); break;
      case 'crop-up': g.upgradeCrop(id); break;
      case 'crop-bed': g.buyBed(id); break;
      case 'buy-bed': g.buyBed(g.selectedCrop); break;
      case 'hire-bot': g.hireBot(id); break;

      case 'boost-ad': this._rewarded('reward_boost', () => g.activateBoost(true)); break;
      case 'boost-crystal': g.activateBoost(false); break;
      case 'mult-buy': g.buyMultiplier(); break;
      case 'voucher-ad': this._rewarded('reward_voucher', () => { s.vouchers++; }); break;
      case 'crystal-ad': this._rewarded('reward_crystal', () => { s.crystals++; }); break;
      case 'chest-ad': this._rewarded('reward_chest_now', () => g.spawnChest()); break;

      case 'prestige': this.show('season'); break;
      case 'season-ad':
        this._rewarded('prestige_boost', () => { this._medalAdBonus = 1; this.refresh(); });
        break;
      case 'season-go': {
        const gain = g.prestigeGain() + this._medalAdBonus;
        if (g.prestige(this._medalAdBonus)) {
          this.closeDialogs();
          this.toast(t('seasonDone', { n: s.season, m: gain }));
        }
        this._medalAdBonus = 0;
        break;
      }
      case 'medal-buy': g.buyMedalUpgrade(id); break;

      case 'offline-claim': g.claimOffline(1); this.closeDialogs(); break;
      case 'offline-double':
        this._rewarded('reward_offline_double', () => { g.claimOffline(2); this.closeDialogs(); });
        break;

      case 'open-rules': this.show('rules'); break;
      case 'open-settings': this._syncSettings(); this.show('settings'); break;
      case 'open-share': this.show('share'); break;
      case 'close': this.closeDialogs(); break;
      case 'reset-ask': this.show('reset'); break;
      case 'reset-go': Save.wipe(); location.reload(); break;
      case 'toggle-sound':
        s.settings.sound = !s.settings.sound;
        Save.data.settings = s.settings; Save.save();
        Audio2.applySettings(); this._syncSoundIcon(); this._syncSettings();
        break;
      case 'replay-tutorial': this.closeDialogs(); g.guide && g.guide.start(); break;
      case 'guide-skip': g.guide && g.guide.stop(); break;
      case 'share': this._share(id); break;
      default: break;
    }
  }

  /** 设置弹框的三个开关（弹框只构建一次，这里接线一次） */
  _wireSettings() {
    const bind = (elId, key) => {
      const el = this.root.querySelector('#' + elId);
      el.addEventListener('click', () => {
        const st = this.game.s.settings;
        st[key] = !st[key];
        Save.data.settings = st;
        Save.save(); Audio2.applySettings();
        this._syncSettings(); this._syncSoundIcon();
      });
    };
    bind('sw-sound', 'sound'); bind('sw-music', 'music'); bind('sw-popups', 'popups');
  }

  _rewarded(key, onReward) {
    Ads.showRewarded(key,
      () => { onReward(); this.game.emit('refresh', {}); },
      () => { this.toast(t('toastAdUnavailable')); Audio2.play('ui_error'); });
  }

  async _share(pid) {
    const nick = (this.root.querySelector('#sh-nick').value || '').trim();
    const r = await Share.share(pid, nick);
    if (r === 'card') {
      this.toast(t('shareCardTip', { p: PLATFORMS.find((x) => x.id === pid).name }));
    } else if (r === 'fail') {
      this.toast(t('shareCopy'));
    }
    Audio2.play('copy');
  }

  _onEvent(ev, d) {
    if (ev === 'need') { this._need(d); return; }
    if (ev === 'phase') { this.root.classList.toggle('playing', d.phase === 'play'); return; }
    if (ev === 'prestige') { this._medalAdBonus = 0; this.switchTab('crops', true); }
    this.refresh();
  }

  _need(d) {
    const map = {
      coins: 'toastNotEnough', vouchers: 'toastNoVoucher', crystals: 'toastNoCrystal',
      medals: 'toastNoMedal', full: 'toastRingFull', botCap: 'toastBotCap', maxed: 'toastMaxed',
    };
    if (d.kind === 'botLevel') this.toast(t('botLockedUntil', { n: d.level }));
    else if (d.kind === 'prevCrop') this.toast(t('toastPrevCrop', { name: cropName(CROP_BY_ID[d.crop]) }));
    else if (map[d.kind]) this.toast(t(map[d.kind]));
    else return;
    Audio2.play('ui_error');
  }

  /* ============================ 面板 ============================ */

  switchTab(id, force) {
    if (!force && this.tab === id) return;
    this.tab = id;
    TABS.forEach((tb) => {
      const el = this.root.querySelector('#tab-' + tb.id);
      if (el) el.classList.toggle('on', tb.id === id);
    });
    this._sig = '';
    this.refresh();
  }

  /** 结构签名：解锁数 / 地块数 / 机器人数 / 等级等变化才重建 DOM，纯数字刷新走属性写入 */
  _signature() {
    const s = this.game.s;
    return [this.tab, getLang(), s.season, s.level,
      CROPS.map((c) => (s.crops[c.id].unlocked ? 1 : 0) + '' + s.crops[c.id].beds).join(''),
      `${s.bots.drone}/${s.bots.bee}/${s.bots.hopper}`, EC.botCap(s),
      Object.values(s.medalShop).join('')].join('|');
  }

  refresh() {
    const s = this.game.s;

    this._txt('#v-coins', fmt(s.coins));
    this._txt('#v-vouchers', String(s.vouchers));
    this._txt('#v-crystals', String(s.crystals));
    this._txt('#v-medals', String(s.medals));
    this._txt('#v-level', String(s.level));
    const fill = this.root.querySelector('#xp-fill');
    if (fill) fill.style.width = (clamp(s.xp / EC.xpNeed(s.level), 0, 1) * 100).toFixed(1) + '%';
    this._txt('#v-rate', `${fmt(EC.perMinute(s))} ${t('hudPerMin')}`);

    const gm = 1 + GAME_CONFIG.economy.multStep * s.multLevel;
    this._set2('#b-mult', `${icon('icon-leaf')}x${gm}`);
    const bb = this.root.querySelector('#b-boost');
    bb.classList.toggle('on', s.boostLeft > 0);
    bb.innerHTML = `${icon('icon-star')}${s.boostLeft > 0
      ? t('hudBoostOn', { t: fmtTime(s.boostLeft) }) : t('hudBoostOff')}`;
    const cb = this.root.querySelector('#b-chest');
    const ready = this.game.chests.length > 0;
    cb.classList.toggle('ready', ready);
    cb.innerHTML = `${icon('icon-chest')}${ready
      ? t('hudChestReady') : t('hudChestWait', { t: fmtTime(s.chestTimer) })}`;

    const sig = this._signature();
    if (sig !== this._sig) { this._sig = sig; this._buildPanel(); }
    if (this.tab === 'crops') this._upCrops();
    else if (this.tab === 'beds') this._upBeds();
    else if (this.tab === 'bots') this._upBots();
    else if (this.tab === 'boost') this._upBoost();
    else this._upSeason();
  }

  _txt(sel, text) {
    const el = this.root.querySelector(sel);
    if (el && el.textContent !== text) el.textContent = text;
  }

  /** 面板内节点写入（只在变化时改 innerHTML，避免打断按压缩态） */
  _set(sel, html) {
    const el = this.body.querySelector(sel);
    if (el && el.innerHTML !== html) el.innerHTML = html;
  }

  _set2(sel, html) {
    const el = this.root.querySelector(sel);
    if (el && el.innerHTML !== html) el.innerHTML = html;
  }

  /** 按钮文案 + 可点击态：不可用直接 disabled，避免扣款失败刷屏 */
  _btn(id, label, enabled) {
    const el = this.body.querySelector('#' + id);
    if (!el) return;
    if (el.innerHTML !== label) el.innerHTML = label;
    if (el.disabled === enabled) el.disabled = !enabled;
    el.classList.toggle('off', !enabled);
  }

  _buildPanel() {
    const s = this.game.s;
    if (this.tab === 'crops') {
      this.body.innerHTML = `<div class="sum">${t('panelSummary',
        { n: EC.plantedBeds(s.beds), max: TOTAL_BEDS })}</div>`
        + CROPS.map((c) => this._cropRow(c)).join('');
    } else if (this.tab === 'beds') {
      this.body.innerHTML = `
        <div class="card"><h3>${t('bedsTitle')}</h3><p>${t('bedsDesc')}</p></div>
        <div class="card">
          <div class="bed-top"><span class="lbl">${t('bedsNextIs')}</span><b id="bed-next-name"></b>
            <span class="sprite" id="bed-next-icon"></span></div>
          <div class="bar"><i id="bed-bar"></i></div>
          <div class="row-note" id="bed-progress"></div>
          <button class="btn primary wide" data-act="buy-bed" data-guide="buy-bed" id="btn-buy-bed"></button>
          <p class="hint">${t('bedsAutoNote')}</p>
        </div>
        <div class="card">
          <div class="mini-head">${icon('icon-leaf')}<b>${t('multTitle')}</b><span id="bd-mult-now"></span></div>
          <button class="btn primary wide" data-act="mult-buy" id="btn-bed-mult"></button>
        </div>`;
    } else if (this.tab === 'bots') {
      this.body.innerHTML = `
        <div class="card head"><h3>${t('botsTitle')}</h3><p>${t('botsDesc')}</p>
          <div class="row-note" id="bot-cap"></div></div>`
        + GAME_CONFIG.bots.types.map((bt) => `
          <div class="card bot">
            <span class="bot-ico">${icon(base(bt.sprite), 'big')}</span>
            <div class="bot-main">
              <span class="nm" id="bot-name-${bt.id}"></span>
              <span class="sub" id="bot-desc-${bt.id}"></span>
              <span class="own" id="bot-own-${bt.id}"></span>
            </div>
            <button class="btn primary" data-act="hire-bot" data-id="${bt.id}" id="bot-btn-${bt.id}"></button>
          </div>`).join('')
        + `<div class="row-note" id="bot-idle">${t('botIdle')}</div>`;
    } else if (this.tab === 'boost') {
      const B = GAME_CONFIG.boost;
      this.body.innerHTML = `
        <div class="card"><h3>${t('boostTitle')}</h3><p>${t('boostDesc')}</p>
          <div class="stat" id="bs-state"></div>
          <div class="btns">
            <button class="btn green" data-act="boost-ad" id="btn-boost-ad"></button>
            <button class="btn" data-act="boost-crystal" id="btn-boost-cr">${t('boostCrystal', { n: B.crystalCost })}</button>
          </div></div>
        <div class="card"><div class="mini-head">${icon('icon-leaf')}<b>${t('multTitle')}</b></div>
          <p>${t('multDesc')}</p><div class="stat" id="ms-state"></div>
          <button class="btn primary wide" data-act="mult-buy" id="btn-mult"></button></div>
        <div class="card"><div class="mini-head">${icon('icon-voucher')}<b>${t('voucherTitle')}</b></div>
          <p>${t('voucherDesc')}</p><div class="stat" id="vs-state"></div>
          <button class="btn wide" data-act="voucher-ad" id="btn-v-ad">${t('voucherWatch')}</button></div>
        <div class="card"><div class="mini-head">${icon('icon-crystal')}<b>${t('crystalTitle')}</b></div>
          <p>${t('crystalDesc')}</p><div class="stat" id="cs-state"></div>
          <button class="btn wide" data-act="crystal-ad" id="btn-c-ad">${t('crystalWatch')}</button></div>
        <div class="card"><div class="mini-head">${icon('icon-chest')}<b>${t('chestNow')}</b></div>
          <div class="stat" id="ch-state"></div>
          <button class="btn wide" data-act="chest-ad" id="btn-ch-ad"></button></div>`;
    } else {
      this.body.innerHTML = `
        <div class="card head"><h3>${t('seasonTitle')}</h3><p>${t('seasonDesc')}</p>
          <div class="stat" id="ps-medal"></div>
          <div class="bar"><i id="ps-bar"></i></div>
          <div class="row-note" id="ps-need"></div>
          <button class="btn danger wide" data-act="prestige" id="btn-prestige"></button></div>
        <div class="card"><h3>${t('shopTitle')}</h3>
          ${GAME_CONFIG.prestige.upgrades.map((u) => `
            <div class="up">
              <div class="up-main"><span class="nm" id="up-name-${u.id}"></span>
                <span class="sub" id="up-desc-${u.id}"></span>
                <span class="lv" id="up-lv-${u.id}"></span></div>
              <button class="btn" data-act="medal-buy" data-id="${u.id}" id="up-btn-${u.id}"></button>
            </div>`).join('')}</div>`;
    }
  }

  _cropRow(c) {
    const st = this.game.s.crops[c.id];
    const prev = CROPS[c.tier - 2];
    const revealed = st.unlocked || !prev || this.game.s.crops[prev.id].unlocked;
    if (!revealed) {
      return `<div class="crow locked">
          <span class="crop-ico">${icon('icon-voucher', 'big')}</span>
          <div class="crop-main"><span class="nm">${t('cropMystery')}</span>
            <span class="sub">${t('cropMysteryDesc')}</span></div>
        </div>`;
    }
    return `<div class="crow${st.unlocked ? '' : ' dark'}" data-id="${c.id}"
        ${st.unlocked ? `data-act="select-crop"` : ''}>
        <span class="crop-ico">${icon(base(c.sprite), 'big')}</span>
        <div class="crop-main">
          <span class="nm" id="cn-${c.id}"></span>
          <div class="stats">
            <span><i>${t('cropYieldEach')}</i><em id="cy-${c.id}"></em></span>
            <span><i>${t('cropGrow')}</i><em id="cg-${c.id}"></em></span>
            <span><i>${t('cropBeds')}</i><em id="cb-${c.id}"></em></span>
            <span><i>${t('cropRate')}</i><em id="cr-${c.id}"></em></span>
          </div>
          <div class="crop-btns">
            <button class="btn tiny" data-act="crop-up" data-id="${c.id}" id="cu-${c.id}"></button>
            <button class="btn tiny primary" data-act="${st.unlocked ? 'crop-bed' : 'unlock-crop'}"
              data-id="${c.id}" id="cx-${c.id}"></button>
          </div>
        </div>
      </div>`;
  }

  _upCrops() {
    const s = this.game.s;
    for (const c of CROPS) {
      const st = s.crops[c.id];
      const prev = CROPS[c.tier - 2];
      if (!(st.unlocked || !prev || s.crops[prev.id].unlocked)) continue;
      if (!st.unlocked) {
        const need = c.vouchers;
        const ok = s.vouchers >= need && s.coins >= c.firstCost && EC.canPlaceMore(c.id, s);
        this._btn('cx-' + c.id, s.vouchers >= need
          ? t('cropUnlockBtn', { cost: fmt(c.firstCost) }) : t('cropNeedVouchers', { n: need }), ok);
        continue;
      }
      const y = EC.bedYield(c, st.level, s);
      const gt = EC.growTime(c, s.medalShop);
      this._set('#cn-' + c.id, `${cropName(c)} · ${t('cropLv', { n: st.level })}`);
      this._set('#cy-' + c.id, fmt(y));
      this._set('#cg-' + c.id, gt.toFixed(1) + 's');
      this._set('#cb-' + c.id, `${st.beds}/${EC.slotCap(c.id)}`);
      this._set('#cr-' + c.id, fmt(st.beds * y / gt * 60));
      const row = this.body.querySelector(`.crow[data-id="${c.id}"]`);
      if (row) row.classList.toggle('sel', this.game.selectedCrop === c.id);
      const upCost = EC.cropUpCost(c, st.level);
      this._btn('cu-' + c.id, t('cropUpgrade', { lv: st.level + 1, cost: fmt(upCost) }), s.coins >= upCost);
      const more = EC.canPlaceMore(c.id, s);
      const bc = EC.bedCost(c, st.beds);
      this._btn('cx-' + c.id, more ? t('cropBuyBed', { cost: fmt(bc) }) : t('cropMaxed'),
        more && s.coins >= bc);
    }
  }

  _upBeds() {
    const s = this.game.s;
    const crop = CROP_BY_ID[this.game.selectedCrop] || CROPS[0];
    const st = s.crops[crop.id];
    const planted = EC.plantedBeds(s.beds);
    this._set('#bed-next-name', `${cropName(crop)} · ${t('cropLv', { n: st.level })}`);
    this._set('#bed-next-icon', icon(base(crop.sprite), 'big'));
    const bar = this.body.querySelector('#bed-bar');
    if (bar) bar.style.width = (planted / TOTAL_BEDS * 100).toFixed(1) + '%';
    this._set('#bed-progress', t('panelSummary', { n: planted, max: TOTAL_BEDS }));
    const more = EC.canPlaceMore(crop.id, s);
    const cost = EC.bedCost(crop, st.beds);
    this._btn('btn-buy-bed', more ? t('bedsBuy', { cost: fmt(cost) }) : t('panelRingFull'),
      more && s.coins >= cost);
    const gm = 1 + GAME_CONFIG.economy.multStep * s.multLevel;
    this._set('#bd-mult-now', t('multNow', { n: gm }));
    const mc = EC.multCost(s.multLevel);
    this._btn('btn-bed-mult', t('multBuy', { n: gm + 1, cost: fmt(mc) }), s.coins >= mc);
  }

  _upBots() {
    const s = this.game.s;
    const total = s.bots.drone + s.bots.bee + s.bots.hopper;
    const cap = EC.botCap(s);
    this._set('#bot-cap', `${t('botOwned', { n: total })} / ${cap}` +
      (total >= cap ? ' · ' + t('toastBotCap') : ''));
    for (const bt of GAME_CONFIG.bots.types) {
      const owned = s.bots[bt.id] || 0;
      const key = 'bot' + bt.id[0].toUpperCase() + bt.id.slice(1);
      this._set('#bot-name-' + bt.id, t(key));
      this._set('#bot-desc-' + bt.id, t(key + 'Desc', { rate: bt.rate }));
      this._set('#bot-own-' + bt.id, t('botOwned', { n: owned }));
      const cost = EC.botCost(bt, owned);
      if (s.level < bt.unlockLevel) this._btn('bot-btn-' + bt.id, t('botLockedUntil', { n: bt.unlockLevel }), false);
      else if (total >= cap) this._btn('bot-btn-' + bt.id, t('toastBotCap'), false);
      else this._btn('bot-btn-' + bt.id, t('botHire', { cost: fmt(cost) }), s.coins >= cost);
    }
    const idle = this.body.querySelector('#bot-idle');
    if (idle) idle.style.display = total ? 'none' : '';
  }

  _upBoost() {
    const s = this.game.s, B = GAME_CONFIG.boost;
    this._set('#bs-state', s.boostLeft > 0
      ? t('boostActive', { t: fmtTime(s.boostLeft) }) : t('boostOff'));
    this._btn('btn-boost-ad', this._adLabel('reward_boost', t('boostWatch', { t: fmtTime(B.duration) })),
      Ads.remaining('reward_boost') > 0);
    this._btn('btn-boost-cr', t('boostCrystal', { n: B.crystalCost }), s.crystals >= B.crystalCost);

    const gm = 1 + GAME_CONFIG.economy.multStep * s.multLevel;
    this._set('#ms-state', t('multNow', { n: gm }));
    const mc = EC.multCost(s.multLevel);
    this._btn('btn-mult', t('multBuy', { n: gm + 1, cost: fmt(mc) }), s.coins >= mc);

    this._set('#vs-state', String(s.vouchers));
    this._btn('btn-v-ad', this._adLabel('reward_voucher', t('voucherWatch')),
      Ads.remaining('reward_voucher') > 0);
    this._set('#cs-state', String(s.crystals));
    this._btn('btn-c-ad', this._adLabel('reward_crystal', t('crystalWatch')),
      Ads.remaining('reward_crystal') > 0);
    this._set('#ch-state', this.game.chests.length ? t('hudChestReady')
      : t('chestIn', { t: fmtTime(s.chestTimer) }));
    this._btn('btn-ch-ad', this._adLabel('reward_chest_now', t('chestNow')),
      Ads.remaining('reward_chest_now') > 0);
  }

  /** 广告按钮带当日剩余次数，用完自动置灰（频控由 ads.js 决定，UI 只呈现） */
  _adLabel(key, text) {
    const r = Ads.remaining(key);
    return r > 0 ? `${text} · ${r}` : text;
  }

  _upSeason() {
    const s = this.game.s;
    const need = EC.prestigeNeed(s.season);
    const gain = this.game.prestigeGain() + this._medalAdBonus;
    this._set('#ps-medal', t('medalOwned', {
      n: s.medals, p: Math.round(GAME_CONFIG.prestige.yieldPerMedal * s.medals * 100) }));
    const bar = this.body.querySelector('#ps-bar');
    if (bar) bar.style.width = (clamp(s.lifetimeEarned / need, 0, 1) * 100).toFixed(1) + '%';
    const ready = s.lifetimeEarned >= need;
    this._set('#ps-need', ready ? t('seasonGain', { n: gain })
      : `${t('seasonNeed', { n: fmt(need) })} · ${fmt(s.lifetimeEarned)}`);
    this._btn('btn-prestige', t('seasonGo'), ready);
    for (const u of GAME_CONFIG.prestige.upgrades) {
      const lv = s.medalShop[u.id] || 0;
      this._set('#up-name-' + u.id, getLang() === 'zh' ? u.nameZh : u.name);
      this._set('#up-desc-' + u.id, getLang() === 'zh' ? u.descZh : u.desc);
      this._set('#up-lv-' + u.id, t('shopLv', { n: lv, max: u.max }));
      const cost = EC.medalUpgradeCost(u, lv);
      this._btn('up-btn-' + u.id, lv >= u.max ? t('shopMax') : t('shopBuy', { n: cost }),
        lv < u.max && s.medals >= cost);
    }
    const ad = this.root.querySelector('#btn-season-ad');
    if (ad) ad.classList.toggle('off', Ads.remaining('prestige_boost') <= 0);
  }

  /* ============================ 弹框 / Toast / 引导 ============================ */

  show(id) {
    this.closeDialogs();
    const el = this.root.querySelector('#dlg-' + id);
    if (!el) return;
    if (id === 'season') {
      this.root.querySelector('#sp-text').innerHTML = `${t('seasonConfirm')}<br><b>${
        t('seasonGain', { n: this.game.prestigeGain() + this._medalAdBonus })}</b>`;
    }
    el.classList.add('show');
    this.root.querySelector('#scrim').classList.add('show');
    Audio2.play('ui_back');
  }

  closeDialogs() {
    this.root.querySelectorAll('.dlg.show').forEach((el) => el.classList.remove('show'));
    this.root.querySelector('#scrim').classList.remove('show');
  }

  toast(msg) {
    const el = this.root.querySelector('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /** 离线收益弹窗（main.js 恢复存档后调用） */
  presentOffline(o) {
    if (!o) return;
    this.root.querySelector('#of-for').textContent = t('offlineFor', { t: fmtTime(o.seconds) });
    this.root.querySelector('#of-coins').textContent = fmt(o.coins);
    this.root.querySelector('#of-note').textContent = o.noBots ? t('offlineNone') : '';
    this.show('offline');
  }

  /** 引导条（tutorial.js 驱动，只做提示不接管输入） */
  setGuideText(text) {
    const bar = this.root.querySelector('#guide-bar');
    if (!bar) return;
    if (!text) { bar.style.display = 'none'; return; }
    bar.style.display = '';
    const step = this.game.guide ? this.game.guide.step + 1 : 0;
    this.root.querySelector('#guide-step').textContent = step ? `${step}/5` : '';
    this.root.querySelector('#guide-text').textContent = text;
  }

  /** DOM 元素中心 → 1280x720 逻辑坐标（引导聚光与金币飞向共用） */
  toLogical(el) {
    if (!el || !el.getBoundingClientRect) return null;
    const r = el.getBoundingClientRect();
    const layer = this.root.getBoundingClientRect();
    const k = layer.width / W;
    if (!r.width || !k || !isFinite(k)) return null;
    return {
      x: (r.left + r.width / 2 - layer.left) / k,
      y: (r.top + r.height / 2 - layer.top) / k,
    };
  }

  /** 金叶飘粒子的终点 */
  coinAnchor() {
    return this.toLogical(this.root.querySelector('#chip-coins')) || { x: 60, y: 30 };
  }

  /* ============================ 设置项 ============================ */

  _syncSettings() {
    const st = this.game.s.settings;
    ['sound', 'music', 'popups'].forEach((k) => {
      const el = this.root.querySelector('#sw-' + k);
      if (el) el.classList.toggle('on', !!st[k]);
    });
  }

  _syncSoundIcon() {
    const on = this.game.s.settings.sound;
    const path = this.root.querySelector('#sp-sound');
    if (path) {
      path.setAttribute('d', on
        ? 'M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-9v2.1a7 7 0 0 1 0 13.8V21a9 9 0 0 0 0-16Z'
        : 'M4 9v6h4l5 4V5L8 9H4Zm14.6 5.4L16.8 13l1.8-1.8 1.4 1.4-1.8 1.8 1.8 1.8-1.4 1.4-1.8-1.8-1.8 1.8-1.4-1.4 1.8-1.8Z');
    }
    const btn = this.root.querySelector('#btn-sound');
    if (btn) btn.title = on ? t('hudBtnSoundOn') : t('hudBtnSoundOff');
  }

  /** 每帧调用：节流刷新倒计时与价格可达性 */
  update(dt) {
    this._acc += dt;
    if (this._acc < 0.12) return;
    this._acc = 0;
    this.refresh();
  }
}

export { UI };
