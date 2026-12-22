/**
 * 契约三方同步测试：constants.ts ↔ 解析 Skill 脚本 ↔ docs/canvas-schema.md
 *
 * 区域契约（AREAS）有三处手工维护的实现，必须逐字段一致：
 *   1. packages/canvas/src/constants.ts（本包，唯一代码权威）
 *   2. .agents/skills/monopane-build/scripts/canvas.mjs（解析 Skill CLI）
 *   3. .agents/skills/monopane-build/scripts/validate-canvas.mjs（深度校验器）
 * 另有 docs/canvas-schema.md 第 2 节的表格与第 3 节的节点类型清单。
 *
 * Skill 脚本是带副作用（读 argv / process.exit）的 CLI，无法直接 import，
 * 因此这里从源码中按字面量截取 AREAS / REGIONS 对象与网格常量再求值
 * （源码是可信的仓库代码）。路径一律基于本文件定位，不依赖 cwd。
 */

import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { CanvasNodeType } from '../types';
import { AREAS, GRID_COLUMN_WIDTH, GRID_ROW_HEIGHT } from '../constants';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../../../', import.meta.url)));

const CANVAS_CLI_SOURCE = readFileSync(
  join(REPO_ROOT, '.agents/skills/monopane-build/scripts/canvas.mjs'),
  'utf8'
);
const VALIDATOR_SOURCE = readFileSync(
  join(REPO_ROOT, '.agents/skills/monopane-build/scripts/validate-canvas.mjs'),
  'utf8'
);
const SCHEMA_DOC = readFileSync(join(REPO_ROOT, 'docs/canvas-schema.md'), 'utf8');

/** 从源码中截取 `const <name> = { ... };` 的对象字面量文本（字符串感知的花括号配对） */
function extractObjectLiteralText(source: string, name: string): string {
  const marker = `const ${name} = `;
  const start = source.indexOf(marker);
  if (start === -1) {
    throw new Error(`源码中找不到 ${marker}`);
  }
  let cursor = start + marker.length;
  while (source[cursor] !== '{') {
    cursor += 1;
  }
  const begin = cursor;
  let depth = 0;
  let quote: string | null = null;
  let escaped = false;
  for (; cursor < source.length; cursor += 1) {
    const ch = source[cursor];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(begin, cursor + 1);
      }
    }
  }
  throw new Error(`字面量 ${name} 未闭合`);
}

/** 求值截取出的对象字面量（源码是可信的仓库代码） */
function evaluateObjectLiteral<T>(source: string, name: string): T {
  const literal = extractObjectLiteralText(source, name);
  return new Function(`return (${literal});`)() as T;
}

/** 从源码中读取 `const <name> = <数字>;` */
function extractNumberConst(source: string, name: string): number {
  const match = source.match(new RegExp(`const ${name} = (\\d+(?:_\\d+)*)`));
  if (!match) {
    throw new Error(`源码中找不到 const ${name}`);
  }
  return Number(match[1].replace(/_/g, ''));
}

/** 截取 markdown 中 startHeading 到下一个同级/任意标题之间的文本 */
function sectionBetween(markdown: string, startHeading: string, endHeading: string): string {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => line.startsWith(startHeading));
  if (start === -1) {
    throw new Error(`文档中找不到标题 ${startHeading}`);
  }
  const end = lines.findIndex((line, index) => index > start && line.startsWith(endHeading));
  if (end === -1) {
    throw new Error(`文档中找不到标题 ${endHeading}`);
  }
  return lines.slice(start, end).join('\n');
}

/** 解析 markdown 表格的数据行（跳过表头行与分隔行）：对 Prettier 的列对齐空白鲁棒 */
function parseMarkdownTable(section: string): string[][] {
  const tableLines = section
    .split('\n')
    .filter((line) => line.trim().startsWith('|'))
    .map((line) =>
      line
        .trim()
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim())
    );
  // 第一行是表头；分隔行（全为 --- ）一并跳过
  return tableLines.filter(
    (cells, index) => index !== 0 && !cells.every((cell) => /^:?-+:?$/.test(cell))
  );
}

/** 去掉单元格里的反引号 */
function stripCode(cell: string): string {
  return cell.replace(/`/g, '');
}

interface ScriptAreaSpec {
  title: string;
  color: string;
  origin: { x: number; y: number };
  columns: number;
  limit: number;
}

describe('区域契约三方同步（constants.ts ↔ skill 脚本 ↔ canvas-schema.md）', () => {
  it('canvas.mjs 的 AREAS 与 constants.ts 的 AREAS 逐字段一致（含顺序）', () => {
    const scriptAreas = evaluateObjectLiteral<Record<string, ScriptAreaSpec>>(
      CANVAS_CLI_SOURCE,
      'AREAS'
    );
    expect(Object.keys(scriptAreas)).toEqual(AREAS.map((area) => area.id));
    for (const area of AREAS) {
      expect(scriptAreas[area.id], area.id).toEqual({
        title: area.title,
        color: area.color,
        origin: { x: area.origin.x, y: area.origin.y },
        columns: area.columns,
        limit: area.limit,
      });
    }
  });

  it('validate-canvas.mjs 的 REGIONS 与 constants.ts 的 AREAS 逐字段一致（含顺序）', () => {
    const validatorRegions = evaluateObjectLiteral<Record<string, ScriptAreaSpec>>(
      VALIDATOR_SOURCE,
      'REGIONS'
    );
    expect(Object.keys(validatorRegions)).toEqual(AREAS.map((area) => area.id));
    for (const area of AREAS) {
      expect(validatorRegions[area.id], area.id).toEqual({
        title: area.title,
        color: area.color,
        origin: { x: area.origin.x, y: area.origin.y },
        columns: area.columns,
        limit: area.limit,
      });
    }
  });

  it('两个 skill 脚本的网格常量等于 GRID_COLUMN_WIDTH / GRID_ROW_HEIGHT', () => {
    expect(extractNumberConst(CANVAS_CLI_SOURCE, 'COL_WIDTH')).toBe(GRID_COLUMN_WIDTH);
    expect(extractNumberConst(CANVAS_CLI_SOURCE, 'ROW_HEIGHT')).toBe(GRID_ROW_HEIGHT);
    expect(extractNumberConst(VALIDATOR_SOURCE, 'COL_WIDTH')).toBe(GRID_COLUMN_WIDTH);
    expect(extractNumberConst(VALIDATOR_SOURCE, 'ROW_HEIGHT')).toBe(GRID_ROW_HEIGHT);
  });

  it('canvas-schema.md 2.1 表：默认标题、配色、原点与 AREAS 一致（含顺序）', () => {
    const rows = parseMarkdownTable(sectionBetween(SCHEMA_DOC, '### 2.1', '### 2.2'));
    expect(rows).toHaveLength(AREAS.length);
    AREAS.forEach((area, index) => {
      const [slotId, title, color, origin] = rows[index];
      expect(stripCode(slotId), 'slot id 顺序').toBe(area.id);
      expect(title, `${area.id} 默认标题`).toBe(area.title);
      expect(stripCode(color), `${area.id} 默认配色`).toBe(area.color);
      expect(JSON.parse(stripCode(origin)), `${area.id} 容器原点`).toEqual({
        x: area.origin.x,
        y: area.origin.y,
      });
    });
  });

  it('canvas-schema.md 2.2 表：列数与节点上限与 AREAS 一致（含顺序）', () => {
    const rows = parseMarkdownTable(sectionBetween(SCHEMA_DOC, '### 2.2', '### 2.3'));
    expect(rows).toHaveLength(AREAS.length);
    AREAS.forEach((area, index) => {
      const [slotId, columns, , limit] = rows[index];
      expect(stripCode(slotId), 'slot id 顺序').toBe(area.id);
      expect(Number(columns), `${area.id} 列数`).toBe(area.columns);
      expect(Number(limit), `${area.id} 节点数上限`).toBe(area.limit);
    });
  });

  it('canvas-schema.md 第 3 节的节点类型清单与 CanvasNodeType 完全一致', () => {
    const section3 = sectionBetween(SCHEMA_DOC, '## 3.', '## 4.');
    const documented = new Set<string>();
    for (const line of section3.split('\n')) {
      // 标题：### 3.1 `db-table` 数据库表 / ### 3.3 `flow-start` / `flow-end` / ...
      if (line.startsWith('### ')) {
        for (const match of line.matchAll(/`([^`]+)`/g)) {
          documented.add(match[1]);
        }
        continue;
      }
      // 3.3 下引用块中列出的派生流程节点：> - `flow-subprocess`：...
      const bullet = line.match(/^>\s*-\s*`([^`]+)`/);
      if (bullet) {
        documented.add(bullet[1]);
      }
    }
    expect([...documented].sort()).toEqual(Object.values(CanvasNodeType).slice().sort());
  });
});
