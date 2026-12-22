/**
 * 轻量浏览器内模拟执行器
 * Lightweight browser-side simulation runner.
 *
 * 遍历规则（起点识别、出边索引、分支选择）来自 `@monopane/canvas` 的纯函数，
 * 这里只负责用定时器驱动节点状态机：idle -> running -> done，
 * 同时把走过的连线标记为流动线（复用编辑器内置的 isFlowingLine + linesManager）。
 */

import {
  findFlowStarts,
  indexFlowOutEdges,
  pickNextFlowEdges,
  type CanvasDocumentJSON,
  type CanvasEdgeJSON,
  type CanvasNodeJSON,
} from '@monopane/canvas';

import type { WorkflowDocument, WorkflowLineEntity } from '@flowgram.ai/free-layout-editor';

import { t } from '../i18n';

export type SimNodeStatus = 'idle' | 'running' | 'done';

export type SimSpeed = 0.5 | 1 | 2;

export interface SimSnapshot {
  running: boolean;
  /** nodeId -> 状态；未出现的节点视为 idle */
  statuses: Record<string, SimNodeStatus>;
}

/** 单步停留时长（1x 速度下） */
const STEP_DURATION = 900;

/** 安全上限，避免数据中存在环时无限递归 */
const MAX_STEPS = 300;

export class CanvasSimulationService {
  private statuses = new Map<string, SimNodeStatus>();

  private flowingLineKeys = new Set<string>();

  private listeners = new Set<() => void>();

  private snapshot: SimSnapshot = { running: false, statuses: {} };

  private timers: ReturnType<typeof setTimeout>[] = [];

  private speed: SimSpeed = 1;

  private refreshLines?: () => void;

  private stepCount = 0;

  /** 尚未执行完成的节点数，归零代表整轮模拟结束 */
  private pending = 0;

  /** 待执行的线条全局刷新帧（rAF），null 表示当前没有排队 */
  private refreshFrame: number | null = null;

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): SimSnapshot => this.snapshot;

  public getSpeed = (): SimSpeed => this.speed;

  public setSpeed = (speed: SimSpeed): void => {
    this.speed = speed;
  };

  public isRunning(): boolean {
    return this.snapshot.running;
  }

  /** 供编辑器 isFlowingLine 使用 */
  public isFlowingLine(line: WorkflowLineEntity): boolean {
    if (this.flowingLineKeys.size === 0) {
      return false;
    }
    const from = line.from?.id;
    const to = line.to?.id;
    if (!from || !to) {
      return false;
    }
    return this.flowingLineKeys.has(this.lineKey(from, to));
  }

  /**
   * 开始模拟执行
   * @returns ok 为 false 时 message 说明原因（无流程起点）
   */
  public start(document: WorkflowDocument): { ok: boolean; message?: string } {
    this.reset();
    /** 编辑器序列化出来的就是本项目的画布文档格式，这里跨过 FlowGram 的类型边界 */
    const json = document.toJSON() as unknown as CanvasDocumentJSON;
    const nodes = json.nodes ?? [];
    const edges = json.edges ?? [];
    const starts = findFlowStarts(nodes);
    if (starts.length === 0) {
      return { ok: false, message: t('画布中没有流程起点（flow-start）节点，无法模拟运行') };
    }

    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const outEdges = indexFlowOutEdges(edges);

    this.refreshLines = () => document.linesManager.forceUpdate();
    this.stepCount = 0;
    this.pending = 0;
    this.snapshot = { running: true, statuses: {} };
    this.emit();
    // 开跑一次全局刷新，清掉上一轮残留的流动线样式
    this.requestLineRefresh();

    starts.forEach((start, index) => {
      this.visit(start.id, undefined, index * 180, nodesById, outEdges);
    });

    return { ok: true };
  }

  /** 停止执行，保留当前状态 */
  public stop(): void {
    this.clearTimers();
    // stop 不改动流动线集合，但要把已排队的刷新立即落到画布上，
    // 保证停止前刚标记的流动线着色与旧实现（同步刷新）一致
    this.flushLineRefresh();
    this.snapshot = { running: false, statuses: { ...this.snapshot.statuses } };
    this.emit();
  }

  /** 停止并清空所有状态 */
  public reset(): void {
    this.clearTimers();
    this.cancelLineRefresh();
    const hadFlowingLines = this.flowingLineKeys.size > 0;
    this.statuses.clear();
    this.flowingLineKeys.clear();
    this.stepCount = 0;
    this.pending = 0;
    this.snapshot = { running: false, statuses: {} };
    this.emit();
    // 流动线集合被清空 → 重新排队一次全局刷新取消残留的流动样式
    if (hadFlowingLines) {
      this.requestLineRefresh();
    }
  }

  /** 重置后 dispose，用于组件卸载 */
  public dispose(): void {
    this.clearTimers();
    this.cancelLineRefresh();
    this.listeners.clear();
  }

  private visit(
    nodeId: string,
    previousNodeId: string | undefined,
    delay: number,
    nodesById: Map<string, CanvasNodeJSON>,
    outEdges: Map<string, CanvasEdgeJSON[]>
  ): void {
    if (!this.snapshot.running || this.stepCount >= MAX_STEPS) {
      return;
    }
    this.stepCount += 1;
    this.pending += 1;
    this.pushTimer(
      setTimeout(() => {
        if (!this.snapshot.running) {
          return;
        }
        if (previousNodeId) {
          const key = this.lineKey(previousNodeId, nodeId);
          if (!this.flowingLineKeys.has(key)) {
            this.flowingLineKeys.add(key);
            // 流动线集合发生变化才安排一次线条全局刷新（同帧多次变化合并为一次）
            this.requestLineRefresh();
          }
        }
        this.setStatus(nodeId, 'running');
        const hold = STEP_DURATION / this.speed;
        this.pushTimer(
          setTimeout(() => {
            if (!this.snapshot.running) {
              return;
            }
            this.setStatus(nodeId, 'done');
            const nextEdges = pickNextFlowEdges(nodesById.get(nodeId), outEdges.get(nodeId));
            nextEdges.forEach((edge, index) => {
              this.visit(edge.targetNodeID, nodeId, index * 140, nodesById, outEdges);
            });
            this.pending -= 1;
            /**
             * 所有分支都走到终点后自动结束，让工具栏的「运行中」状态能回到「已完成」
             */
            if (this.pending <= 0) {
              this.snapshot = { running: false, statuses: { ...this.snapshot.statuses } };
              this.emit();
            }
          }, hold)
        );
      }, delay)
    );
  }

  private setStatus(nodeId: string, status: SimNodeStatus): void {
    this.statuses.set(nodeId, status);
    this.snapshot = {
      running: this.snapshot.running,
      statuses: { ...this.snapshot.statuses, [nodeId]: status },
    };
    this.emit();
  }

  /**
   * 通知状态订阅者；不再无条件触发线条重绘。
   * 线条刷新改为仅在流动线集合变化时（见 visit / reset / start）经 rAF 合并执行
   */
  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  /** 排队一次线条全局刷新，同一帧内的多次排队合并为一次 forceUpdate */
  private requestLineRefresh(): void {
    if (this.refreshFrame !== null) {
      return;
    }
    this.refreshFrame = requestAnimationFrame(() => {
      this.refreshFrame = null;
      this.refreshLines?.();
    });
  }

  /** 取消排队的刷新帧并立即同步执行一次（用于 stop，保证最后一批着色不丢） */
  private flushLineRefresh(): void {
    this.cancelLineRefresh();
    this.refreshLines?.();
  }

  /** 取消排队的刷新帧（reset / dispose 用，避免帧回调触及已废弃的画布） */
  private cancelLineRefresh(): void {
    if (this.refreshFrame !== null) {
      cancelAnimationFrame(this.refreshFrame);
      this.refreshFrame = null;
    }
  }

  private clearTimers(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers = [];
  }

  private pushTimer(timer: ReturnType<typeof setTimeout>): void {
    this.timers.push(timer);
  }

  private lineKey(from: string, to: string): string {
    return `${from}->${to}`;
  }
}

/** 全局单例：供编辑器 isFlowingLine 与节点卡片共同访问 */
export const simulationService = new CanvasSimulationService();
