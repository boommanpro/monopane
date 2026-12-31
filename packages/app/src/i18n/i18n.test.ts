import { join, relative, resolve } from 'node:path';
import { readdirSync, readFileSync, statSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';
import ts from 'typescript';

import { LOCALE_STORAGE_KEY, resolveLocale, setLocale, syncLocaleInUrl } from './index';
import { EN_US } from './en-US';

// jsdom 环境下 import.meta.url 不是 file: 协议，改用 vitest 的工作目录（包根）定位源码
const SRC_DIR = resolve(process.cwd(), 'src');
const I18N_DIR = join(SRC_DIR, 'i18n');

/** CJK 统一表意文字与全角标点 */
const CJK = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
const PLACEHOLDER = /\{[A-Za-z_]\w*\}/g;

/**
 * 允许直接写中文的位置（文件相对 src 的路径 → 允许的字面量）。
 * 新增条目前先想想能不能改成 t('…')；这里只放「本来就不是界面文案」的字符串
 */
const ALLOWED_HARDCODED: Record<string, readonly string[]> = {
  // FlowGram 引擎的提示文案映射：key 是引擎英文原文，value 是给中文界面的译文
  'hooks/use-editor-props.tsx': ['不再提示', '按住 {{key}} 可以将节点拖出'],
};

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      // 文案表本身与单测不参与扫描
      return path === I18N_DIR ? [] : listSourceFiles(path);
    }
    if (!/\.(ts|tsx)$/.test(name) || /\.test\.|\.d\.ts$/.test(name)) {
      return [];
    }
    return [path];
  });
}

/** 收集每个源码文件里 t('…') 的 key 与绕过 t() 的中文字面量 */
function scanSources(): { used: Map<string, string[]>; hardcoded: string[]; dynamic: string[] } {
  const used = new Map<string, string[]>();
  const hardcoded: string[] = [];
  const dynamic: string[] = [];
  const rel = (path: string) => relative(SRC_DIR, path).split('\\').join('/');

  for (const file of listSourceFiles(SRC_DIR)) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    const where = (node: ts.Node) =>
      `${rel(file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;

    const visit = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 't'
      ) {
        const [first] = node.arguments;
        if (first && ts.isStringLiteralLike(first)) {
          used.set(first.text, [...(used.get(first.text) ?? []), where(node)]);
        } else {
          // key 必须是字面量，文案表守卫才知道哪些 key 被用到
          dynamic.push(`${where(node)}: t() 的第一个参数必须是字符串字面量`);
        }
      }
      if (
        containsCJK(node) &&
        !isMessageArgument(node) &&
        !isConsoleArgument(node) &&
        !isTypePosition(node) &&
        !isStyleTemplate(node)
      ) {
        const allowed = ALLOWED_HARDCODED[rel(file)] ?? [];
        if (!(ts.isStringLiteralLike(node) && allowed.includes(node.text))) {
          hardcoded.push(`${where(node)}: ${literalText(node)}`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { used, hardcoded, dynamic };
}

function literalText(node: ts.Node): string {
  if (ts.isTemplateExpression(node)) {
    return `\`${node.head.text}\${…}\``;
  }
  return (node as ts.StringLiteralLike).text;
}

function containsCJK(
  node: ts.Node
): node is ts.StringLiteralLike | ts.TemplateExpression | ts.JsxText {
  if (ts.isJsxText(node)) {
    return CJK.test(node.text);
  }
  if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
    const text = ts.isTemplateExpression(node)
      ? node.head.text + node.templateSpans.map((span) => span.literal.text).join('')
      : node.text;
    return CJK.test(text);
  }
  return false;
}

/** t('…') 与 tTitle(title) 的第一个参数：前者是 key，后者是可能命中契约默认标题的数据 */
function isMessageArgument(node: ts.Node): boolean {
  const parent = node.parent;
  return (
    !!parent &&
    ts.isCallExpression(parent) &&
    parent.arguments[0] === node &&
    ts.isIdentifier(parent.expression) &&
    (parent.expression.text === 't' || parent.expression.text === 'tTitle')
  );
}

function isConsoleArgument(node: ts.Node): boolean {
  const call = node.parent;
  return (
    !!call &&
    ts.isCallExpression(call) &&
    ts.isPropertyAccessExpression(call.expression) &&
    ts.isIdentifier(call.expression.expression) &&
    call.expression.expression.text === 'console'
  );
}

/** styled-components / css 模板字符串里只有样式与注释，不是界面文案 */
function isStyleTemplate(node: ts.Node): boolean {
  const tag = node.parent;
  return (
    !!tag &&
    ts.isTaggedTemplateExpression(tag) &&
    ts.isPropertyAccessExpression(tag.tag) &&
    /^(styled|css)$/.test(tag.tag.expression.getText())
  );
}

function isTypePosition(node: ts.Node): boolean {
  const parent = node.parent;
  // 字面量类型（'是' | '否'）与 case 分支比较的是数据，不是界面文案
  return !!parent && (ts.isLiteralTypeNode(parent) || ts.isCaseClause(parent));
}

describe('i18n', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** 按给定链接重新加载文案模块（语言在模块加载期判定） */
  async function loadI18n(search: string): Promise<typeof import('./index')> {
    window.history.replaceState(null, '', `/${search}`);
    vi.resetModules();
    return import('./index');
  }

  it('没有链接参数与偏好时跟随浏览器语言（jsdom 的 navigator.language 是 en-US）', async () => {
    const i18n = await loadI18n('');
    expect(i18n.getLocale()).toBe('en-US');
    expect(document.documentElement.lang).toBe('en-US');
  });

  it('中文界面文案原样输出并填充占位符', async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN');
    const i18n = await loadI18n('');
    expect(i18n.getLocale()).toBe('zh-CN');
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(i18n.t('已导入 {name}', { name: 'order.json' })).toBe('已导入 order.json');
    expect(i18n.t('不在文案表里的中文')).toBe('不在文案表里的中文');
  });

  it('英文界面查英文文案表，缺失的占位符原样保留', async () => {
    const i18n = await loadI18n('?lang=en-US');
    expect(i18n.getLocale()).toBe('en-US');
    expect(document.documentElement.lang).toBe('en-US');
    expect(i18n.t('搜索节点')).toBe('Search nodes');
    expect(i18n.t('已导入 {name}', { name: 'order.json' })).toBe('Imported order.json');
    expect(i18n.t('已导入 {name}')).toBe('Imported {name}');
  });

  it('英文界面下文案表没有的条目回落到 canvas 文案的英文表，再没有就原样返回', async () => {
    const i18n = await loadI18n('?lang=en-US');
    expect(EN_US['数据库结构与关联']).toBeUndefined();
    expect(i18n.t('数据库结构与关联')).toBe('Database & relations');
    expect(i18n.t('不在任何文案表里的中文')).toBe('不在任何文案表里的中文');
  });

  it('语言判定顺序：?lang= > localStorage 偏好 > 浏览器语言', () => {
    const env = { search: '', stored: null, navigatorLanguage: 'zh-CN' };
    expect(resolveLocale(env)).toBe('zh-CN');
    expect(resolveLocale({ ...env, navigatorLanguage: 'en-US' })).toBe('en-US');
    expect(resolveLocale({ ...env, navigatorLanguage: 'zh-TW' })).toBe('zh-CN');
    expect(resolveLocale({ ...env, navigatorLanguage: 'fr' })).toBe('en-US');
    expect(resolveLocale({ ...env, stored: 'en-US' })).toBe('en-US');
    expect(resolveLocale({ ...env, search: '?lang=zh-CN', stored: 'en-US' })).toBe('zh-CN');
    // 非法取值一律忽略
    expect(resolveLocale({ ...env, search: '?lang=fr', stored: 'fr' })).toBe('zh-CN');
    expect(
      resolveLocale({ search: '?x=1&lang=en-US', stored: null, navigatorLanguage: 'zh-CN' })
    ).toBe('en-US');
  });

  it('默认只改写链接里已有的 ?lang=，保留其余参数与 hash', () => {
    expect(syncLocaleInUrl('https://a.b/c?readonly=1#/group-flow', 'en-US')).toBeNull();
    expect(syncLocaleInUrl('https://a.b/c/?lang=zh-CN&readonly=1#/group-flow', 'en-US')).toBe(
      'https://a.b/c/?lang=en-US&readonly=1#/group-flow'
    );
    expect(syncLocaleInUrl('not a url', 'en-US')).toBeNull();
  });

  it.each([true, false])('链接没有 lang 时，仅在偏好写入失败后补上参数（可写：%s）', (writable) => {
    const href = 'https://a.b/c?readonly=1#/group-flow';
    const reload = vi.fn();
    const replaceState = vi.fn();
    vi.stubGlobal('window', { location: { href, reload }, history: { replaceState } });
    if (!writable) {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
        throw new DOMException('quota exceeded', 'QuotaExceededError');
      });
    }

    setLocale('zh-CN');

    if (writable) {
      expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-CN');
      expect(replaceState).not.toHaveBeenCalled();
    } else {
      expect(replaceState).toHaveBeenCalledWith(
        null,
        '',
        'https://a.b/c?readonly=1&lang=zh-CN#/group-flow'
      );
    }
    expect(reload).toHaveBeenCalledOnce();
  });

  it('语言偏好保存在约定的 localStorage key 下', () => {
    expect(LOCALE_STORAGE_KEY).toBe('monopane-locale');
  });
});

describe('文案表与源码保持一致', () => {
  const { used, hardcoded, dynamic } = scanSources();

  it('每个 t() 的 key 都有英文文案', () => {
    const missing = [...used.keys()].filter((key) => !(key in EN_US));
    expect(missing, `缺少英文文案：${missing.join(' | ')}`).toEqual([]);
  });

  it('英文文案表没有多余的条目', () => {
    const extra = Object.keys(EN_US).filter((key) => !used.has(key));
    expect(extra, `未被使用的文案：${extra.join(' | ')}`).toEqual([]);
  });

  it('英文文案的占位符与中文原文一致', () => {
    for (const [key, value] of Object.entries(EN_US)) {
      expect(placeholders(value), key).toEqual(placeholders(key));
    }
  });

  it('t() 的 key 都是字符串字面量', () => {
    expect(dynamic).toEqual([]);
  });

  it('界面文案都经过 t()，没有绕过文案表的中文字面量', () => {
    expect(hardcoded, hardcoded.join('\n')).toEqual([]);
  });
});

function placeholders(text: string): string[] {
  return (text.match(PLACEHOLDER) ?? []).sort();
}
