/**
 * ============================================================================
 * assets.js —— 素材清单与预加载
 * ----------------------------------------------------------------------------
 * 开屏进度条由本模块的真实加载进度驱动。图片走 Image()（file:// 单文件版可用），
 * 任何一张失败都不阻塞启动（渲染层对缺图有程序化降级绘制）。
 * ============================================================================
 */
import { img, imgReady } from '../art/util.js';

const DIR = 'assets/images/';

/** 全部原创素材（AI 生成 + 色度键切片，无原作资源） */
export const IMAGE_LIST = [
  'bg-sky.webp', 'field.webp', 'well.webp', 'hand.webp', 'logo.webp', 'marker.webp',
  'rotate-hint.webp',
  'bed-open.webp', 'bed-locked.webp',
  'crop-tomato.webp', 'crop-pepper.webp', 'crop-melon.webp', 'crop-corn.webp',
  'crop-bloom.webp', 'crop-puffbeet.webp', 'crop-ironpump.webp', 'crop-starberry.webp',
  'stage-seed.webp', 'stage-sprout.webp', 'stage-young.webp', 'stage-bush.webp',
  'bot-drone.webp', 'bot-bee.webp', 'bot-hopper.webp',
  'icon-leaf.webp', 'icon-voucher.webp', 'icon-crystal.webp', 'icon-medal.webp',
  'icon-chest.webp', 'icon-pot.webp', 'icon-star.webp', 'icon-gear.webp',
];

/** 运行时图片 URL 解析：单文件版由 build 脚本注入 data URI 表，普通版走相对路径。
    file:// 下相对路径的图片会把画布标成跨源污染，截图/分享卡片就再也读不出像素了，
    所以 single.html 必须内联。 */
const INLINE = (typeof window !== 'undefined' && window.__OO_INLINE) || {};
export function url(name) {
  if (name.startsWith('data:') || name.startsWith('http')) return name;
  return INLINE[name] || DIR + name;
}
export const Assets = {
  /** 预加载全部图片，onProgress(0..1) */
  async preload(onProgress) {
    let done = 0;
    await Promise.all(IMAGE_LIST.map((name) => new Promise((resolve) => {
      const el = new Image();
      el.onload = el.onerror = () => { done++; onProgress && onProgress(done / IMAGE_LIST.length); resolve(); };
      el.src = url(name);
    })));
    return { total: IMAGE_LIST.length, ok: IMAGE_LIST.filter((n) => imgReady(url(n))).length };
  },

  get(name) { return img(url(name)); },
  ready(name) { return imgReady(url(name)); },
};
