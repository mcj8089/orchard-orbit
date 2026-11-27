/**
 * ============================================================================
 * audio.js —— 音频管理
 * ----------------------------------------------------------------------------
 * 预加载 assets/audio/ 下全部原创合成 WAV（tools/gen_audio.py 生成，无采样来源）。
 *  · play(name, {vol, rate})  单发音效（同名 70ms 去重，防止连点炸耳）
 *  · playVar(name)            随机变调（收获音更自然）
 *  · music(name)              无缝循环 BGM，旧曲淡出、新曲淡入
 *  · applySettings()          读取存档开关
 * 全链路异常防护：AudioContext 不可用 / 解码失败 / file:// 均静默降级。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { Save } from './save.js';

const MANIFEST = GAME_CONFIG.audio;
/* 单文件版由 build 脚本注入 data URI 表：file:// 下 fetch 相对路径必然被 CORS 拦死 */
const INLINE = (typeof window !== 'undefined' && window.__OO_AUDIO) || {};

class AudioManager {
  constructor() {
    this.buffers = new Map();
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.currentMusic = null;
    this.musicSource = null;
    this._recent = new Map();
    this.unlocked = false;
    this.disabled = false;
  }

  async preload(onProgress) {
    const names = Object.keys(MANIFEST);
    let done = 0;
    await Promise.all(names.map(async (name) => {
      const meta = MANIFEST[name];
      try {
        const src = INLINE[name];
        /* 没有内联表又跑在 file:// 上：浏览器禁止 fetch 本地文件，直接跳过避免 404 刷屏 */
        if (!src && location.protocol === 'file:') throw new Error('file:// audio disabled');
        const res = await fetch(src || `assets/audio/${name}.wav`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const ab = await res.arrayBuffer();
        const ctx = this.ensureCtx();
        if (!ctx) throw new Error('audio disabled');
        const buf = await ctx.decodeAudioData(ab);
        this.buffers.set(name, { buf, meta });
      } catch (e) {
        if (e.message !== 'file:// audio disabled') console.warn('[audio] 加载失败(忽略): ' + name);
      }
      done++;
      onProgress && onProgress(done / names.length);
    }));
    return this.buffers.size;
  }

  ensureCtx() {
    if (!this.disabled) {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) throw new Error('AudioContext unsupported');
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 1;
          this.masterGain.connect(this.ctx.destination);
          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = 1;
          this.sfxGain.connect(this.masterGain);
          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = 0;
          this.musicGain.connect(this.masterGain);
        } catch (e) {
          console.warn('[audio] 无法创建 AudioContext，静音运行');
          this.ctx = null;
          this.disabled = true;
        }
      }
      /* 未解锁（首次点击前）绝不 resume()：24 个并发解码各报一次 autoplay 警告 */
      if (this.unlocked && this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    return this.ctx;
  }

  unlock() {
    this.unlocked = true;
    try {
      this.ensureCtx();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (e) { this.disabled = true; }
  }

  applySettings() {
    const s = Save.data.settings;
    if (this.sfxGain) this.sfxGain.gain.value = s.sound ? 1 : 0;
    if (this.musicGain) {
      this.musicGain.gain.value = (s.music && this.currentMusic)
        ? (MANIFEST[this.currentMusic]?.vol ?? 0.5) : 0;
    }
  }

  play(name, opt = {}) {
    if (!this.ctx || !this.sfxGain) return;
    const entry = this.buffers.get(name);
    if (!entry) return;
    if (!Save.data.settings.sound) return;
    const now = performance.now();
    const last = this._recent.get(name);
    if (last && now - last < 70) return;
    this._recent.set(name, now);
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = entry.buf;
      src.playbackRate.value = opt.rate ?? 1;
      const g = this.ctx.createGain();
      g.gain.value = (opt.vol ?? 1) * (entry.meta.vol ?? 1);
      src.connect(g); g.connect(this.sfxGain);
      src.start();
    } catch (e) { /* 播放异常静默 */ }
  }

  playVar(name, baseVol = 1) {
    this.play(name, { vol: baseVol, rate: 0.93 + Math.random() * 0.14 });
  }

  music(name) {
    if (!this.ctx) { this.currentMusic = name; return; }
    if (this.currentMusic === name) return;
    const s = Save.data.settings;
    const t0 = this.ctx.currentTime;
    if (this.musicSource) {
      const old = this.musicSource;
      const cur = this.musicGain.gain.value;
      this.musicGain.gain.cancelScheduledValues(t0);
      this.musicGain.gain.setValueAtTime(cur, t0);
      this.musicGain.gain.linearRampToValueAtTime(0, t0 + 0.6);
      setTimeout(() => { try { old.stop(); } catch (e) {} }, 700);
      this.musicSource = null;
    }
    this.currentMusic = name;
    if (!name) return;
    const entry = this.buffers.get(name);
    if (!entry) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = entry.buf;
      src.loop = true;
      src.connect(this.musicGain);
      src.start();
      this.musicSource = src;
      this.musicGain.gain.setValueAtTime(0, t0);
      this.musicGain.gain.linearRampToValueAtTime(
        s.music ? (entry.meta.vol ?? 0.5) : 0, t0 + 1.2);
    } catch (e) { /* 静默 */ }
  }
}

export const Audio2 = new AudioManager();
