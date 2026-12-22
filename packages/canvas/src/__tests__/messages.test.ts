import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it } from 'vitest';

import { validateCanvasFile } from '../validate';
import { MESSAGES_EN_US, getCanvasLocale, msg, setCanvasLocale } from '../messages';
import { collectLayoutIssues } from '../layout-issues';

const SRC_DIR = fileURLToPath(new URL('../', import.meta.url));

/** 从源码里收集 msg('…') 与 needTitle('…') 用到的中文模板 */
function collectTemplates(fileName: string): string[] {
  const source = readFileSync(`${SRC_DIR}${fileName}`, 'utf8');
  const templates = new Set<string>();
  const pattern = /\b(?:msg|needTitle)\(\s*(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    templates.add(match[2]);
  }
  return [...templates];
}

describe('messages', () => {
  afterEach(() => {
    setCanvasLocale('zh-CN');
  });

  it('默认语言为中文，模板原样输出', () => {
    expect(getCanvasLocale()).toBe('zh-CN');
    expect(msg('节点 {id} 缺少 meta.position', { id: 'db-user' })).toBe(
      '节点 db-user 缺少 meta.position'
    );
  });

  it('英文按文案表翻译并填充占位符', () => {
    setCanvasLocale('en-US');
    expect(msg('节点 {id} 缺少 meta.position', { id: 'db-user' })).toBe(
      'Node db-user is missing meta.position'
    );
    expect(
      msg('节点 {id} 坐标 {x:{x},y:{y}} 不符合 x % {col} / y % {row} 的网格', {
        id: 'n1',
        x: 10,
        y: 20,
        col: 460,
        row: 380,
      })
    ).toBe('Node n1 at {x:10,y:20} is off the x % 460 / y % 380 grid');
  });

  it('文案表里没有的模板与缺失的占位符都原样保留', () => {
    setCanvasLocale('en-US');
    expect(msg('自定义区域标题')).toBe('自定义区域标题');
    expect(msg('节点 {id} 缺少 meta.position')).toBe('Node {id} is missing meta.position');
  });

  it('契约默认区域标题可翻译，自定义标题原样返回', () => {
    setCanvasLocale('en-US');
    expect(msg('数据库结构与关联')).toBe('Database & relations');
  });

  it('切换语言只影响之后的输出，切回中文后恢复', () => {
    const template = '连线自环：{id}';
    const args = { id: 'n1' };
    expect(msg(template, args)).toBe('连线自环：n1');
    setCanvasLocale('en-US');
    expect(msg(template, args)).toBe('Edge loops back to its own node: n1');
    setCanvasLocale('zh-CN');
    expect(msg(template, args)).toBe('连线自环：n1');
  });
});

describe('messages 的文案表与调用处保持一致', () => {
  const used = new Set([
    ...collectTemplates('validate.ts'),
    ...collectTemplates('layout-issues.ts'),
  ]);
  /** 区域默认标题通过 msg(findAreaById(id)?.title) 间接使用，不在模板字面量里 */
  const areaTitles = new Set([
    '数据库结构与关联',
    '项目架构',
    '代码流程',
    '项目运行逻辑',
    '时序图',
    '数据流图',
  ]);

  it('每个 msg 模板都有英文文案', () => {
    const missing = [...used].filter((template) => !(template in MESSAGES_EN_US));
    expect(missing).toEqual([]);
  });

  it('英文文案表没有多余的条目', () => {
    const extra = Object.keys(MESSAGES_EN_US).filter(
      (key) => !used.has(key) && !areaTitles.has(key)
    );
    expect(extra).toEqual([]);
  });

  it('英文文案的占位符与中文模板一致', () => {
    const placeholders = (text: string) => (text.match(/\{[A-Za-z_]\w*\}/g) ?? []).sort();
    for (const template of used) {
      expect(placeholders(MESSAGES_EN_US[template])).toEqual(placeholders(template));
    }
  });
});

describe('校验提示随语言切换', () => {
  it('中文输出与历史文案逐字一致', () => {
    const result = validateCanvasFile({ nodes: [{ id: 'a' }] });
    expect(result).toEqual({ ok: false, message: '第 1 个节点缺少 id 或 type' });

    const issues = collectLayoutIssues({
      nodes: [
        {
          id: 'group-db',
          type: 'group',
          meta: { position: { x: 10, y: 0 } },
          data: { blockIDs: [] },
        },
      ],
      edges: [],
    });
    expect(issues).toContain('区域「数据库结构与关联」原点应为 {x:0,y:0}，实际为 {"x":10,"y":0}');
  });

  it('英文输出走文案表', () => {
    setCanvasLocale('en-US');
    const result = validateCanvasFile({ nodes: [{ id: 'a' }] });
    expect(result).toEqual({ ok: false, message: 'Node #1 is missing id or type' });

    const issues = collectLayoutIssues({
      nodes: [
        {
          id: 'group-db',
          type: 'group',
          meta: { position: { x: 10, y: 0 } },
          data: { blockIDs: [] },
        },
      ],
      edges: [],
    });
    expect(issues).toContain(
      'Area "Database & relations" should start at {x:0,y:0}, found {"x":10,"y":0}'
    );
  });
});
