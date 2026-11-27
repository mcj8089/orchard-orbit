/**
 * ============================================================================
 * main.js —— 启动链与主循环
 * ----------------------------------------------------------------------------
 * 顺序（任何一步失败都不能阻塞玩家进入对局）：
 *   ① 语言初始化（URL ?lang 仅供调试）② 画布/DOM 等比适配 ③ SDK + 域名锁
 *   ④ 素材 + 音频真实预加载驱动开屏进度 ⑤ 点击开始：解锁音频、BGM、引擎上线
 *   ⑥ 离线收益结算 ⑦ rAF 主循环（逻辑 dt 夹紧，掉帧不吃判定）。
 * 表现层与逻辑层通过事件解耦：本文件是唯一把引擎事件翻译成音效/粒子/飘字的地方。
 * ============================================================================
 */
import { GAME_CONFIG } from '../config/game.config.js';
import { initLocale, getLang, t } from '../config/locales.js';
import { CROP_BY_ID, TOTAL_BEDS } from '../config/levels.js';
import { W, H, fmt } from './art/util.js';
import { Assets, url } from './core/assets.js';
import { Audio2 } from './core/audio.js';
import { Save } from './core/save.js';
import { Share } from './core/share.js';
import { Ads } from './core/ads.js';
import { GameSDKInstance } from './sdk/sdk.js';
import { Fx } from './art/fx.js';
import { Renderer } from './art/render.js';
import { Game } from './game/engine.js';
import { Guide } from './game/tutorial.js';
import { UI } from './ui/ui.js';
import { plantedBeds } from './game/economy.js';

const QS = new URLSearchParams(location.search);
const LANG = initLocale(QS.get('lang'));

/* ------------------------------- 适配 ------------------------------- */
const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });

function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, GAME_CONFIG.canvas.maxPixelRatio);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = Math.min(window.innerWidth / W, window.innerHeight / H);
  stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  document.documentElement.style.setProperty('--ui-scale', String(k));
  updateRotateHint();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);

/* ------------------------- 竖屏提示 -------------------------
   本作只有固定 16:9 横屏版（禁止 9:16 竖屏版），竖屏手机上舞台只能缩成一条，
   字会小到看不清。这里浮一条不挡操作的小提示，玩家也可以直接关掉继续竖着玩。 */
const hint = document.createElement('div');
hint.id = 'rotate-hint';
hint.innerHTML = `<img src="${url('rotate-hint.webp')}" alt="">`
  + `<span class="rh-tx"></span>`
  + `<button type="button" class="rh-x" aria-label="${t('rotateClose')}">×</button>`;
document.body.appendChild(hint);
let hintClosed = false;
function updateRotateHint() {
  const portrait = window.innerHeight > window.innerWidth * 1.08;
  const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const on = portrait && touch && !hintClosed;
  hint.classList.toggle('show', on);
  if (on) hint.querySelector('.rh-tx').textContent = t('rotateHint');
}
hint.querySelector('.rh-x').addEventListener('click', () => { hintClosed = true; updateRotateHint(); });

/* ------------------------------- 开屏 ------------------------------- */
const splash = document.getElementById('splash');
let splashDone = false;

function buildSplash() {
  const ring = ['crop-tomato.webp', 'crop-pepper.webp', 'crop-melon.webp', 'crop-corn.webp',
    'crop-bloom.webp', 'crop-puffbeet.webp', 'crop-ironpump.webp', 'crop-starberry.webp']
    .map((f, i) => `<img class="orbit-crop" src="${url(f)}" alt="" style="--a:${i * 45}deg">`).join('');
  splash.innerHTML = `
    <div class="sp-sky"></div>
    <div class="sp-cloud c1"></div><div class="sp-cloud c2"></div><div class="sp-cloud c3"></div>
    <div class="sp-inner">
      <div class="sp-orbit">
        <div class="sp-wheel">${ring}</div>
        <img class="sp-logo" src="${url('logo.webp')}" alt="${GAME_CONFIG.meta.title}">
      </div>
      <div class="sp-bar"><i id="sp-fill"></i></div>
      <div class="sp-status" id="sp-status">${t('splashLoading')} · 0%</div>
      <button class="sp-start" id="sp-start" style="display:none">${t('splashTapToStart')}</button>
      <div class="sp-tip" id="sp-tip">${t('splashTip1')}</div>
      <a class="sp-site" href="${GAME_CONFIG.meta.siteUrl}" target="_blank" rel="noopener">${GAME_CONFIG.meta.site}</a>
    </div>`;
  splash._fill = splash.querySelector('#sp-fill');
  splash._status = splash.querySelector('#sp-status');
  splash._start = splash.querySelector('#sp-start');
  splash._tip = splash.querySelector('#sp-tip');
}

function setProgress(p, label) {
  if (!splash._fill) return;
  splash._fill.style.width = (Math.min(1, p) * 100).toFixed(1) + '%';
  splash._status.textContent = `${label || t('splashLoading')} · ${Math.round(Math.min(1, p) * 100)}%`;
}

function readySplash() {
  splash._start.style.display = '';
  splash.classList.add('ready');
  const tips = ['splashTip1', 'splashTip2', 'splashTip3'];
  let i = 0;
  clearInterval(splash._tipTimer);
  splash._tipTimer = setInterval(() => {
    i = (i + 1) % tips.length;
    splash._tip.textContent = t(tips[i]);
  }, 3200);
}

/* ------------------------------- 主体 ------------------------------- */
let game = null, ui = null, fx = null, renderer = null;
let last = 0, running = false, bootPct = 0;

/** 引擎事件 → 音效 / 粒子 / 飘字（表现层唯一接线点） */
function wireEffects() {
  const tierBig = (id) => (CROP_BY_ID[id] ? CROP_BY_ID[id].tier >= 4 : false);
  game.on((ev, d) => {
    switch (ev) {
      case 'harvest': {
        const crop = CROP_BY_ID[d.crop];
        fx.harvest(d.x, d.y, d.gain, crop && crop.tint, ui.coinAnchor());
        if (d.source === 'tap') Audio2.play(tierBig(d.crop) ? 'harvest_big' : 'harvest_small');
        else Audio2.play('coin_pickup', { vol: 0.45 });
        if (d.source === 'tap') game.shake = Math.max(game.shake, GAME_CONFIG.fx.shakeHarvest * (tierBig(d.crop) ? 1.6 : 1));
        break;
      }
      case 'water':
        fx.water(d.x, d.y);
        Audio2.playVar('water', 0.9);
        break;
      case 'buyBed':
        fx.celebrate(game.slots[d.slot].x, game.slots[d.slot].y - 20, '#ffe36b', 16);
        Audio2.play('plant'); Audio2.play('buy_ok');
        GameSDKInstance.track('buy_bed', { crop: d.crop, cost: d.cost });
        break;
      case 'unlock':
        Audio2.play('unlock');
        if (d.slot >= 0) fx.celebrate(game.slots[d.slot].x, game.slots[d.slot].y - 24, '#8f5cf0', 30);
        ui.toast(t('toastUnlocked', { name: getLang() === 'zh' ? CROP_BY_ID[d.crop].nameZh : CROP_BY_ID[d.crop].name }));
        GameSDKInstance.track('crop_unlock', { crop: d.crop });
        break;
      case 'upgradeCrop': Audio2.play('upgrade'); break;
      case 'buyMult': Audio2.play('upgrade'); break;
      case 'levelup':
        Audio2.play('levelup');
        fx.celebrate(GAME_CONFIG.layout.field.cx, GAME_CONFIG.layout.field.cy, '#5fc94a', 34);
        ui.toast(t('toastLevelUp', { n: d.level, p: Math.round(d.level * GAME_CONFIG.economy.levelYieldGain * 100) }));
        break;
      case 'hireBot': Audio2.play('bot_start'); GameSDKInstance.track('hire_bot', { bot: d.bot, cost: d.cost }); break;
      case 'chestSpawn': Audio2.play('chest_appear'); break;
      case 'chestOpen':
        Audio2.play('chest_open');
        fx.celebrate(d.x, d.y, '#ffc42e', 34);
        fx.popup(d.x, d.y - 40, '+' + Math.floor(d.coins), '#fff6cf', 30);
        ui.toast(t('toastChest', {
          v: [t('toastChestLeaves', { n: Math.floor(d.coins) }), t('toastChestCrystal', { n: d.crystals }),
            d.voucher ? t('toastChestVoucher', { n: d.voucher }) : ''].filter(Boolean).join(' · ') }));
        break;
      case 'boost': Audio2.play('boost_on'); break;
      case 'prestige':
        Audio2.play('prestige');
        Ads.showInterstitial('interstitial_season');
        fx.prestige(GAME_CONFIG.layout.field.cx, GAME_CONFIG.layout.field.cy);
        GameSDKInstance.track('prestige', { season: d.season, medals: d.gained });
        break;
      case 'medalUpgrade': Audio2.play('upgrade'); break;
      case 'offlineClaim':
        Audio2.play('coin_pickup');
        fx.popup(GAME_CONFIG.layout.field.cx, GAME_CONFIG.layout.field.cy - 60, '+' + fmt(d.coins), '#fff6cf', 34);
        break;
      default: break;
    }
  });
}

function loop(ts) {
  if (!running) return;
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0);
  last = ts;
  game.s.playedSeconds += dt;
  game.update(dt);
  game.guide && game.guide.update(dt);
  fx.update(dt);
  ui.update(dt);
  renderer.draw(dt);
}

/** 开始对局（开屏点击 / ?autostart 自动化） */
function startRound() {
  if (splashDone) return;
  splashDone = true;
  splash.classList.add('hide');
  setTimeout(() => { splash.style.display = 'none'; }, 620);

  Audio2.unlock();
  Audio2.applySettings();
  Audio2.music('bgm_play');
  Ads.showInterstitial('splash_interstitial');

  game.start();
  if (!Save.data.tutorialSeen) {
    Save.data.tutorialSeen = true;
    Save.save();
    game.guide.start();
  }
  const offline = game.computeOffline();
  if (offline && offline.coins > 0) {
    game.pendingOffline = offline;
    ui.presentOffline(offline);
  }
  GameSDKInstance.track('game_start', { level: game.s.level, beds: plantedBeds(game.s.beds), season: game.s.season });
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}

async function boot() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
  document.title = LANG === 'zh' ? GAME_CONFIG.meta.titleZh : GAME_CONFIG.meta.title;
  fit();
  buildSplash();

  /* 域名锁 + SDK（未授权域名直接终止，不初始化任何游戏逻辑） */
  const allowed = await GameSDKInstance.init();
  if (!allowed) return;

  /* 分享：站点文案跟随语言，截图与战绩由游戏注入 */
  Share.gameTitle = LANG === 'zh' ? GAME_CONFIG.meta.titleZh : GAME_CONFIG.meta.title;
  Share.hook((ev, data) => GameSDKInstance.track(ev, data));
  Ads.hook((ev, data) => GameSDKInstance.track(ev, data));
  Share.setSnapshot(() => {
    const cv = document.createElement('canvas');
    cv.width = 900; cv.height = Math.round(900 * H / W);
    cv.getContext('2d').drawImage(canvas, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.86);
  });
  Share.setCardData(() => ({
    level: game ? game.s.level : 1,
    bedsText: game ? plantedBeds(game.s.beds) + '/' + TOTAL_BEDS : '',
    earnedText: game ? Math.floor(game.s.totalEarned) : 0,
  }));

  /* 真实预加载：图片 + 音频，进度条不造假；超时兜底放行，绝不把玩家锁在开屏 */
  await new Promise((res) => {
    let imgDone = 0, audioDone = 0, settled = false;
    const finish = () => { if (settled) return; settled = true; res(); };
    const tick = () => {
      if (settled) return;
      bootPct = (imgDone + audioDone) / 2;
      setProgress(bootPct);
      if (bootPct >= 1) finish();
    };
    Assets.preload((p) => { imgDone = Math.max(imgDone, p); tick(); }).catch(() => { imgDone = 1; tick(); });
    Audio2.preload((p) => { audioDone = Math.max(audioDone, p); tick(); }).catch(() => { audioDone = 1; tick(); });
    setTimeout(finish, GAME_CONFIG.boot.preloadTimeoutMs);
  });

  /* 引擎与界面 */
  game = new Game(canvas);
  fx = new Fx();
  renderer = new Renderer(canvas, game, fx);
  ui = new UI(game);
  game.guide = new Guide(game, ui);
  wireEffects();

  setProgress(1, t('splashLoading'));
  readySplash();

  /* 指针视差（纯表现） */
  window.addEventListener('pointermove', (e) => {
    renderer.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  });

  splash.addEventListener('pointerdown', () => {
    /* 浏览器要求手势后才能出声：第一次触碰就把开屏 BGM 铺上 */
    Audio2.unlock();
    Audio2.applySettings();
    Audio2.music('bgm_menu');
  }, { once: true });
  splash.addEventListener('click', startRound);
  document.addEventListener('visibilitychange', () => { if (document.hidden) Save.save(); });
  window.addEventListener('pagehide', () => Save.save());

  /* 自动化测试钩子：线上默认不挂，只有显式带 ?oo=1 才暴露实例句柄。
     作弊注资 game.grant() 另有 debug.grants 闸门，交付版是关的。 */
  if (QS.get('oo') === '1') {
    window.__OO = { game, ui, fx, renderer, Audio2, Assets, Save, startRound, plantedBeds };
  }
  if (QS.get('autostart') === '1') startRound();
  if (GAME_CONFIG.debug.skipSplash) startRound();
}

boot().catch((err) => {
  console.error('[boot] 启动失败', err);
  if (splash) {
    splash.classList.add('ready');
    if (splash._status) splash._status.textContent = String(err && err.message || err);
  }
});
