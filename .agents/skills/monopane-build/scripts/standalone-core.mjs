/**
 * 单体 HTML「数据注入」的唯一实现（零依赖 ESM）
 *
 * 这里收敛了三处曾经重复的逻辑，保持字节级一致的语义：
 *   1. packages/app/src/export/standalone-html.ts（浏览器端导出）
 *   2. packages/app/scripts/build-standalone.mjs（仓库内构建脚本）
 *   3. .agents/skills/monopane-build/scripts/canvas.mjs 的 check（等价性核对）
 *
 * 原理：viewer 模板里有一段占位脚本 `window.__CANVAS_DATA__ = null;`，
 * 构建时把它替换为序列化后的画布 JSON，得到可离线双击打开的自包含 HTML。
 * 数据里的 `<` 统一转义为 `\u003c`，避免 `</script>` 提前闭合脚本标签。
 */

/** 模板中的占位脚本（与 build-viewer-template.mjs / standalone-html.ts 约定一致） */
export const DATA_PLACEHOLDER = 'window.__CANVAS_DATA__ = null;';

/** 注入后产物中的数据标记前缀（等价性核对用它定位注入数据） */
export const DATA_MARK = 'window.__CANVAS_DATA__ = ';

/**
 * 序列化画布文档：JSON.stringify 后把所有 `<` 转义为 \u003c。
 * 与浏览器端导出（standalone-html.ts）的序列化完全一致。
 */
export function serializeCanvasData(document) {
  return JSON.stringify(document).replace(/</g, '\\u003c');
}

/**
 * 把画布文档注入模板：用真实数据替换占位脚本。
 * 必须用函数形式的 replace：数据里可能包含 $& / $' 等字符，
 * 直接传字符串会被当成替换模式解释。
 */
export function injectCanvasData(template, document) {
  const payload = serializeCanvasData(document);
  return template.replace(DATA_PLACEHOLDER, () => `window.__CANVAS_DATA__ = ${payload};`);
}

/** 从 HTML 中提取 window.__CANVAS_DATA__ = {...}（字符串感知的花括号配对），找不到返回 null */
export function extractInjectedData(html) {
  const markAt = html.indexOf(DATA_MARK);
  if (markAt === -1) return null;
  let i = markAt + DATA_MARK.length;
  while (i < html.length && html[i] !== '{') i++;
  if (i >= html.length) return null;
  const start = i;
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * 等价性比较：与 checkEquivalence 今日使用的判断一致——
 * 两边的 JSON 字符串逐字节相同才算等价（键序也参与比较）。
 */
export function documentsEquivalent(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
