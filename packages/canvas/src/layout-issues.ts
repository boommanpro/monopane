/**
 * 布局不变量检查（供「画布校验」功能与测试共同使用）
 *
 * 把 docs/canvas-schema.md 第 2、5 节的清单变成可执行断言：
 * 区域容器契约（原点 / blockIDs / 上限）、子节点网格坐标、节点字段必填、连线语义。
 * 返回空数组代表完全合规。
 */

import { CanvasNodeType } from './types';
import { msg } from './messages';
import type { CanvasDocumentJSON, CanvasNodeJSON } from './document';
import { findAreaById, GRID_COLUMN_WIDTH, GRID_ROW_HEIGHT } from './constants';

const VALID_TYPES = new Set<string>(Object.values(CanvasNodeType));

/** 收集一份画布文档中所有违反布局契约的地方 */
export function collectLayoutIssues(document: CanvasDocumentJSON): string[] {
  const issues: string[] = [];
  const nodes = document.nodes ?? [];
  const edges = document.edges ?? [];
  const byId = new Map<string, CanvasNodeJSON>();

  nodes.forEach((node) => {
    if (byId.has(node.id)) {
      issues.push(msg('节点 id 重复：{id}', { id: node.id }));
      return;
    }
    byId.set(node.id, node);
  });

  /** 子节点 id -> 所属区域 slot id */
  const childArea = new Map<string, string>();
  const groupBySlot = new Map<string, CanvasNodeJSON>();
  const startCountByArea = new Map<string, number>();

  /**
   * 报错时优先显示文档自定义标题，缺失则回退契约默认标题；
   * 契约默认标题会随界面语言翻译，自定义标题原样返回
   */
  const regionLabel = (slotId: string): string => {
    const group = groupBySlot.get(slotId);
    const title = group?.data?.title;
    if (typeof title === 'string' && title) return title;
    return msg(findAreaById(slotId)?.title ?? slotId);
  };

  // ---- 区域容器 ----
  // 区域按容器 id（slot）识别，标题 / 配色由文档决定（产品文档模式可自定义）。
  // 注意：不要求「全部区域都存在」——用户可以在编辑器中清空 / 删除某个区域，
  // 全区域完整性只在内置示例与 Skill 产出侧做校验。
  nodes
    .filter((node) => node.type === CanvasNodeType.Area)
    .forEach((group) => {
      const area = findAreaById(group.id);
      if (!area) {
        issues.push(msg('未知区域容器 id「{id}」', { id: group.id }));
        return;
      }
      if (groupBySlot.has(area.id)) {
        issues.push(msg('区域容器重复：{id}', { id: area.id }));
      }
      groupBySlot.set(area.id, group);

      const position = group.meta?.position;
      if (position?.x !== area.origin.x || position?.y !== area.origin.y) {
        issues.push(
          msg('区域「{region}」原点应为 {x:{x},y:{y}}，实际为 {actual}', {
            region: regionLabel(group.id),
            x: area.origin.x,
            y: area.origin.y,
            actual: JSON.stringify(position),
          })
        );
      }

      const blockIDs: unknown = group.data?.blockIDs;
      if (!Array.isArray(blockIDs)) {
        issues.push(
          msg('区域「{region}」缺少 data.blockIDs 数组', { region: regionLabel(group.id) })
        );
        return;
      }
      blockIDs.forEach((id: string) => {
        if (!byId.has(id)) {
          issues.push(
            msg('区域「{region}」的 blockIDs 引用了不存在的节点：{id}', {
              region: regionLabel(group.id),
              id,
            })
          );
          return;
        }
        const owner = childArea.get(id);
        if (owner) {
          issues.push(
            msg('节点 {id} 同时属于「{owner}」与「{region}」', {
              id,
              owner: regionLabel(owner),
              region: regionLabel(group.id),
            })
          );
          return;
        }
        childArea.set(id, area.id);
      });

      const counted = blockIDs.filter((id: string) => byId.get(id)?.type !== CanvasNodeType.Note);
      if (counted.length > area.limit) {
        issues.push(
          msg('区域「{region}」节点数 {count} 超过上限 {limit}', {
            region: regionLabel(group.id),
            count: counted.length,
            limit: area.limit,
          })
        );
      }
    });

  // ---- 子节点 ----
  nodes.forEach((node) => {
    if (!VALID_TYPES.has(String(node.type))) {
      issues.push(msg('节点 {id} 的 type「{type}」不合法', { id: node.id, type: node.type }));
      return;
    }
    if (node.type === CanvasNodeType.Area) {
      return;
    }
    const areaId = childArea.get(node.id);
    if (!areaId) {
      issues.push(msg('节点 {id} 不在任何区域容器的 blockIDs 中', { id: node.id }));
      return;
    }
    const area = findAreaById(areaId)!;

    const position = node.meta?.position;
    if (!position) {
      issues.push(msg('节点 {id} 缺少 meta.position', { id: node.id }));
      return;
    }
    if (position.x % GRID_COLUMN_WIDTH !== 0 || position.y % GRID_ROW_HEIGHT !== 0) {
      issues.push(
        msg('节点 {id} 坐标 {x:{x},y:{y}} 不符合 x % {col} / y % {row} 的网格', {
          id: node.id,
          x: position.x,
          y: position.y,
          col: GRID_COLUMN_WIDTH,
          row: GRID_ROW_HEIGHT,
        })
      );
    }
    if (position.x < 0 || position.y < 0) {
      issues.push(msg('节点 {id} 坐标为负', { id: node.id }));
    }
    if (position.x >= area.columns * GRID_COLUMN_WIDTH) {
      issues.push(
        msg('节点 {id} 超出区域「{region}」的 {columns} 列范围', {
          id: node.id,
          region: regionLabel(areaId),
          columns: area.columns,
        })
      );
    }

    const data = node.data ?? {};
    const needTitle = (template: string) => {
      if (!data.title) issues.push(msg(template, { id: node.id }));
    };
    switch (node.type) {
      case CanvasNodeType.DbTable:
        needTitle('表节点 {id} 缺少 data.title');
        if (!Array.isArray(data.fields) || data.fields.length === 0) {
          issues.push(msg('表节点 {id} 的 data.fields 必须是非空数组', { id: node.id }));
        }
        break;
      case CanvasNodeType.ArchComponent:
        needTitle('架构节点 {id} 缺少 data.title');
        if (!data.category) issues.push(msg('架构节点 {id} 缺少 data.category', { id: node.id }));
        break;
      case CanvasNodeType.FlowDecision:
        needTitle('判断节点 {id} 缺少 data.title');
        if (data.defaultBranch !== 'yes' && data.defaultBranch !== 'no') {
          issues.push(msg('判断节点 {id} 的 defaultBranch 必须是 "yes" 或 "no"', { id: node.id }));
        }
        break;
      case CanvasNodeType.FlowStart: {
        needTitle('流程节点 {id} 缺少 data.title');
        const next = (startCountByArea.get(areaId) ?? 0) + 1;
        startCountByArea.set(areaId, next);
        if (next > 1) {
          issues.push(msg('区域「{region}」放了多个 flow-start', { region: regionLabel(areaId) }));
        }
        break;
      }
      case CanvasNodeType.FlowEnd:
      case CanvasNodeType.FlowStep:
      case CanvasNodeType.DbView:
      case CanvasNodeType.SeqParticipant:
      case CanvasNodeType.SeqMessage:
      case CanvasNodeType.DfSource:
      case CanvasNodeType.DfTransform:
      case CanvasNodeType.DfStore:
        needTitle('节点 {id} 缺少 data.title');
        break;
      case CanvasNodeType.Note:
        if (typeof data.note !== 'string' || !data.note.trim()) {
          issues.push(msg('便签节点 {id} 的 data.note 应是非空字符串', { id: node.id }));
        }
        break;
      default:
        break;
    }
  });

  // ---- 连线 ----
  edges.forEach((edge, index) => {
    const source = byId.get(edge.sourceNodeID);
    const target = byId.get(edge.targetNodeID);
    if (!source) {
      issues.push(
        msg('edges[{index}] 的 sourceNodeID 不存在：{id}', { index, id: edge.sourceNodeID })
      );
    }
    if (!target) {
      issues.push(
        msg('edges[{index}] 的 targetNodeID 不存在：{id}', { index, id: edge.targetNodeID })
      );
    }
    if (!source || !target) return;

    if (source.id === target.id) issues.push(msg('连线自环：{id}', { id: source.id }));
    if (source.type === CanvasNodeType.Area || target.type === CanvasNodeType.Area) {
      issues.push(
        msg('连线不能连接区域容器：{source} → {target}', { source: source.id, target: target.id })
      );
    }

    const from = childArea.get(source.id);
    const to = childArea.get(target.id);
    if (from && to && from !== to) {
      issues.push(
        msg('跨区域连线：{source}({from}) → {target}({to})', {
          source: source.id,
          from,
          target: target.id,
          to,
        })
      );
    }

    const kind = edge.data?.kind;
    if (kind === 'db-relation' && !edge.data?.relation) {
      issues.push(
        msg('表关联 {source} → {target} 缺少 relation', { source: source.id, target: target.id })
      );
    }
    if (kind === 'flow' && source.type === CanvasNodeType.FlowDecision) {
      const port = edge.sourcePortID;
      if (port !== 'yes' && port !== 'no') {
        issues.push(msg('判断节点 {id} 的出边缺少 sourcePortID（yes / no）', { id: source.id }));
      }
    }
  });

  return issues;
}
