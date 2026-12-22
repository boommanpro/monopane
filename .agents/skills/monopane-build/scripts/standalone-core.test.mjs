/**
 * standalone-core.mjs 的单元测试：序列化 / 注入 / 提取 / 等价性比较
 *
 * 运行：node --test .agents/skills/monopane-build/scripts/*.test.mjs
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DATA_MARK,
  DATA_PLACEHOLDER,
  documentsEquivalent,
  extractInjectedData,
  injectCanvasData,
  serializeCanvasData,
} from './standalone-core.mjs';

/** 仓库根（本文件位于 .agents/skills/monopane-build/scripts/，向上四级） */
const REPO_ROOT = fileURLToPath(new URL('../../../..', import.meta.url));
/** 真实 viewer 模板是构建产物（gitignore），本地恰好存在时做一次端到端 round-trip */
const REAL_TEMPLATE = join(REPO_ROOT, 'packages', 'app', 'public', 'viewer-template.html');
const REAL_EXAMPLE = join(REPO_ROOT, 'examples', 'monopane-canvas.json');

const makeTemplate = (marker = DATA_PLACEHOLDER) =>
  `<!DOCTYPE html><html><head><title>模板</title></head><body><script>${marker}</script>` +
  `<p>尾部内容保持不变</p></body></html>`;

test('serializeCanvasData 与旧实现一致：所有 < 转义为 \\u003c', () => {
  const doc = { nodes: [{ note: 'a<b</script><img src=x onerror=1>' }], edges: [] };
  assert.equal(serializeCanvasData(doc), JSON.stringify(doc).replace(/</g, '\\u003c'));
  assert.ok(!serializeCanvasData(doc).includes('</script>'));
});

test('injectCanvasData：占位符被替换、其余内容字节不变、$& 等替换模式不被解释', () => {
  const template = makeTemplate();
  const doc = { nodes: [{ id: 'a', note: "magic $& $` $' $$" }], edges: [] };
  const html = injectCanvasData(template, doc);

  assert.ok(html.includes(`${DATA_MARK}{"nodes":[`));
  assert.ok(!html.includes(DATA_PLACEHOLDER));
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.endsWith('<p>尾部内容保持不变</p></body></html>'));
  // $& 等模式按字面量进入数据
  assert.ok(html.includes("$& $` $' $$"));
});

test('round-trip：注入 → 提取 → JSON.parse 还原原始文档（unicode / 引号 / < / 反斜杠）', () => {
  const template = makeTemplate();
  const doc = {
    schemaVersion: '1.1',
    nodes: [
      { id: 'n1', type: 'note', data: { note: '中文 🎨 "双引号" \'单引号\' `反引号`' } },
      { id: 'n2', type: 'note', data: { note: '<b>加粗</b> </script><script>alert(1)</script>' } },
      { id: 'n3', type: 'note', data: { note: '反斜杠 \\\\ 与换行\n制表\t结束' } },
      { id: 'n4', type: 'note', data: { note: "替换模式 $& $' $` $$" } },
    ],
    edges: [],
  };
  const html = injectCanvasData(template, doc);
  const extracted = extractInjectedData(html);
  assert.ok(extracted, '应能提取出注入数据');
  assert.deepEqual(JSON.parse(extracted), doc);
});

test('extractInjectedData：字符串感知的花括号配对', () => {
  // 无标记 / 无对象体
  assert.equal(extractInjectedData('没有任何标记'), null);
  assert.equal(extractInjectedData(`${DATA_MARK} 后面没有花括号`), null);

  // 字符串里的花括号、引号、转义不干扰配对
  const doc = { a: '包含 } { 和 "与\' 与 ` 的文本', b: { c: [1, 2] } };
  const html = `前缀 ${DATA_MARK}${JSON.stringify(doc)}; 后缀`;
  assert.deepEqual(JSON.parse(extractInjectedData(html)), doc);

  const docWithQuotes = { text: 'he said "hi" and \\\\ then }' };
  const html2 = `${DATA_MARK}${JSON.stringify(docWithQuotes)}`;
  assert.deepEqual(JSON.parse(extractInjectedData(html2)), docWithQuotes);
});

test('documentsEquivalent：与今日 checkEquivalence 的比较语义一致', () => {
  const a = { nodes: [{ id: 'x', data: { title: 'T' } }], edges: [{ sourceNodeID: 'x' }] };
  assert.equal(documentsEquivalent(a, structuredClone(a)), true);
  assert.equal(
    documentsEquivalent(a, { ...a, nodes: [{ id: 'x', data: { title: '改' } }] }),
    false
  );
  assert.equal(documentsEquivalent(a, { ...a, edges: [] }), false);
  assert.equal(documentsEquivalent(null, null), true);
  assert.equal(documentsEquivalent({}, []), false);
});

test('常量：占位符与数据标记与既有实现逐字符一致', () => {
  assert.equal(DATA_PLACEHOLDER, 'window.__CANVAS_DATA__ = null;');
  assert.equal(DATA_MARK, 'window.__CANVAS_DATA__ = ');
});

test(
  '真实模板 round-trip（模板为构建产物，缺失则跳过）',
  { skip: !existsSync(REAL_TEMPLATE) },
  () => {
    const template = readFileSync(REAL_TEMPLATE, 'utf8');
    assert.ok(template.includes(DATA_PLACEHOLDER), '模板应包含占位标记');
    const doc = JSON.parse(readFileSync(REAL_EXAMPLE, 'utf8'));
    const canvasData = {
      schemaVersion: doc.schemaVersion ?? '1.1',
      nodes: doc.nodes,
      edges: doc.edges ?? [],
    };
    const html = injectCanvasData(template, canvasData);
    assert.ok(!html.includes(DATA_PLACEHOLDER), '注入后不应残留占位符');
    const extracted = JSON.parse(extractInjectedData(html));
    assert.deepEqual(extracted.nodes, canvasData.nodes);
    assert.deepEqual(extracted.edges, canvasData.edges);
  }
);
