/**
 * 界面文案的国际化
 *
 * - 以中文原文为 key：`t('搜索节点')` 在英文界面查英文文案表，查不到时原样返回中文，
 *   因此中文永远是兜底，漏翻只表现为「夹杂中文」而不会报错
 * - 文案在模块加载期求值（节点注册表、表单元数据都是模块级常量），所以切换语言的做法是
 *   「保存偏好 + 重新加载页面」，而不是运行期热切换
 * - 语言判定顺序：`?lang=` 链接参数 > localStorage 偏好 > 浏览器语言（中文为 zh-CN，其余为 en-US）
 * - canvas 包的提示文案（区域默认标题、校验提示）不在本表里时交给 @monopane/canvas 的 msg()
 */

import { setCanvasLocale, msg as canvasMsg, type CanvasLocale } from '@monopane/canvas';

import { EN_US } from './en-US';

/** 界面语言，与 canvas 包的文案语言共用同一组取值 */
export type Locale = CanvasLocale;

export type MessageArgs = Record<string, string | number>;

export const LOCALE_STORAGE_KEY = 'monopane-locale';

/** 语言切换菜单的选项（label 用各语言自己的写法，不经过翻译） */
export const LOCALE_OPTIONS: ReadonlyArray<{ id: Locale; label: string }> = [
  { id: 'zh-CN', label: '简体中文' },
  { id: 'en-US', label: 'English' },
];

export function isLocale(value: unknown): value is Locale {
  return value === 'zh-CN' || value === 'en-US';
}

export interface LocaleEnv {
  /** location.search */
  search: string;
  /** localStorage 里保存的偏好 */
  stored: string | null;
  /** navigator.language */
  navigatorLanguage: string;
}

/** 纯函数：按 优先级 判定语言，便于单测 */
export function resolveLocale(env: LocaleEnv): Locale {
  let fromUrl: string | null = null;
  try {
    fromUrl = new URLSearchParams(env.search).get('lang');
  } catch {
    fromUrl = null;
  }
  if (isLocale(fromUrl)) return fromUrl;
  if (isLocale(env.stored)) return env.stored;
  return env.navigatorLanguage.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

/**
 * 更新链接中已有的 `lang` 参数；仅在偏好无法保存时补上缺失的参数。
 */
export function syncLocaleInUrl(href: string, next: Locale, addIfMissing = false): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (!addIfMissing && !url.searchParams.has('lang')) return null;
  url.searchParams.set('lang', next);
  return url.toString();
}

function readLocaleEnv(): LocaleEnv {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    // 隐私模式 / file:// 下 localStorage 可能不可用
    stored = null;
  }
  return {
    search: typeof window === 'undefined' ? '' : window.location.search,
    stored,
    navigatorLanguage: typeof navigator === 'undefined' ? 'zh-CN' : navigator.language,
  };
}

let current: Locale = typeof window === 'undefined' ? 'zh-CN' : resolveLocale(readLocaleEnv());

export function getLocale(): Locale {
  return current;
}

// canvas 包的校验提示、区域默认标题跟随界面语言；<html lang> 供读屏软件与浏览器翻译识别
setCanvasLocale(current);
if (typeof document !== 'undefined') {
  document.documentElement.lang = current;
}

/**
 * 切换界面语言：保存偏好后重新加载页面。
 * 不能用 location.replace(新地址)：地址只有 hash 不同（或完全相同）时浏览器按页内跳转处理，不会重载
 */
export function setLocale(next: Locale): void {
  let useUrlFallback = false;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    useUrlFallback = true;
  }
  if (typeof window === 'undefined') {
    return;
  }
  const synced = syncLocaleInUrl(window.location.href, next, useUrlFallback);
  if (synced) {
    window.history.replaceState(null, '', synced);
  }
  window.location.reload();
}

/**
 * 区域 / 容器标题：数据里的标题可能是契约默认标题（如「数据库结构与关联」），
 * 也可能是用户自定义的。默认标题跟随界面语言翻译，自定义标题原样显示
 */
export function tTitle(title: string): string {
  return t(title);
}

const PLACEHOLDER = /\{([A-Za-z_]\w*)\}/g;
const hasOwn = (object: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(object, key);

/**
 * 取一条界面文案
 * @param message 中文原文模板，`{name}` 为占位符
 * @param args 占位符取值；缺失的占位符原样保留，便于排查
 */
export function t(message: string, args: MessageArgs = {}): string {
  let text = message;
  if (current === 'en-US') {
    text = hasOwn(EN_US, message) ? EN_US[message] : canvasMsg(message);
  }
  return text.replace(PLACEHOLDER, (match, key: string) =>
    hasOwn(args, key) ? String(args[key]) : match
  );
}
