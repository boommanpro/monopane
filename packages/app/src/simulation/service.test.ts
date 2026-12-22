/**
 * 浏览器内模拟执行器的单测
 *
 * 不依赖 FlowGram：document 用「toJSON + linesManager.forceUpdate」的最小假体代替，
 * 定时器 / rAF 用 vitest 假时钟精确推进，验证状态机与「流动线集合变化才刷新」。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CanvasSimulationService } from './service';

/** 最小假 document：toJSON 返回单链流程 s -> a -> e */
function makeFakeDocument(options?: { withoutStart?: boolean }) {
  const forceUpdate = vi.fn();
  const json = {
    nodes: options?.withoutStart
      ? [
          { id: 'a', type: 'flow-step', meta: {}, data: {} },
          { id: 'e', type: 'flow-end', meta: {}, data: {} },
        ]
      : [
          { id: 's', type: 'flow-start', meta: {}, data: {} },
          { id: 'a', type: 'flow-step', meta: {}, data: {} },
          { id: 'e', type: 'flow-end', meta: {}, data: {} },
        ],
    edges: options?.withoutStart
      ? [{ sourceNodeID: 'a', targetNodeID: 'e' }]
      : [
          { sourceNodeID: 's', targetNodeID: 'a' },
          { sourceNodeID: 'a', targetNodeID: 'e' },
        ],
  };
  const document = {
    toJSON: () => json,
    linesManager: { forceUpdate },
  };
  return { forceUpdate, document };
}

/** isFlowingLine 用到的最小假连线 */
function fakeLine(from: string, to: string) {
  return { from: { id: from }, to: { id: to } };
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CanvasSimulationService', () => {
  it('没有流程起点时无法开始，也不触发任何线条刷新', () => {
    const { forceUpdate, document } = makeFakeDocument({ withoutStart: true });
    const service = new CanvasSimulationService();
    const result = service.start(document as never);
    expect(result.ok).toBe(false);
    // 中英文提示里都带 flow-start，断言不依赖测试环境的界面语言
    expect(result.message).toContain('flow-start');
    vi.advanceTimersByTime(5000);
    expect(forceUpdate).not.toHaveBeenCalled();
    expect(service.isRunning()).toBe(false);
  });

  it('整轮模拟：只在流动线集合变化与 start 时刷新线条', () => {
    const { forceUpdate, document } = makeFakeDocument();
    const service = new CanvasSimulationService();
    expect(service.start(document as never)).toEqual({ ok: true });
    expect(service.isRunning()).toBe(true);

    // start 排队的「清残留」刷新帧落地（rAF 在假时钟 +16ms 处触发）
    vi.advanceTimersByTime(16);
    expect(forceUpdate).toHaveBeenCalledTimes(1);

    // s 完成：s->a 标记流动，但刷新合并进帧、尚未落地
    vi.advanceTimersByTime(884);
    expect(forceUpdate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(8);
    expect(forceUpdate).toHaveBeenCalledTimes(1);

    // 帧落地
    vi.advanceTimersByTime(16);
    expect(forceUpdate).toHaveBeenCalledTimes(2);

    // a 完成：a->e 标记流动；状态变化本身不再触发刷新
    vi.advanceTimersByTime(876);
    expect(forceUpdate).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(16);
    expect(forceUpdate).toHaveBeenCalledTimes(3);

    // e 完成：整轮结束，节点状态通知照常，但不再有线条刷新
    vi.advanceTimersByTime(1000);
    expect(forceUpdate).toHaveBeenCalledTimes(3);
    expect(service.isRunning()).toBe(false);
  });

  it('isFlowingLine 只认走过的连线，reset 后全部取消并补一次刷新', () => {
    const { forceUpdate, document } = makeFakeDocument();
    const service = new CanvasSimulationService();
    service.start(document as never);
    // 走到 s 完成、s->a 标记流动（第一次刷新是 start 的清残留帧）
    vi.advanceTimersByTime(1000);
    expect(forceUpdate).toHaveBeenCalledTimes(2);
    expect(service.isFlowingLine(fakeLine('s', 'a') as never)).toBe(true);
    expect(service.isFlowingLine(fakeLine('a', 'e') as never)).toBe(false);
    expect(service.isFlowingLine(fakeLine('x', 'y') as never)).toBe(false);

    service.reset();
    // 流动线集合立即清空
    expect(service.isFlowingLine(fakeLine('s', 'a') as never)).toBe(false);
    // 清空本身算一次集合变化 → 补一次全局刷新
    vi.advanceTimersByTime(16);
    expect(forceUpdate).toHaveBeenCalledTimes(3);

    // 再 reset：已无流动线，不再刷新
    service.reset();
    vi.advanceTimersByTime(100);
    expect(forceUpdate).toHaveBeenCalledTimes(3);
  });

  it('stop 会把排队中的刷新立即落到画布上，并保留流动线状态', () => {
    const { forceUpdate, document } = makeFakeDocument();
    const service = new CanvasSimulationService();
    service.start(document as never);
    // 先落地 start 的清残留帧
    vi.advanceTimersByTime(16);
    expect(forceUpdate).toHaveBeenCalledTimes(1);
    // 推进到 s 完成并把 s->a 标记为流动，此时它的刷新帧还在排队
    vi.advanceTimersByTime(892);
    expect(service.isFlowingLine(fakeLine('s', 'a') as never)).toBe(true);
    expect(service.isRunning()).toBe(true);
    expect(forceUpdate).toHaveBeenCalledTimes(1);

    // 刷新帧还在排队时 stop：同步 flush，不再等下一帧
    service.stop();
    expect(forceUpdate).toHaveBeenCalledTimes(2);
    expect(service.isRunning()).toBe(false);
    // stop 保留状态
    expect(service.isFlowingLine(fakeLine('s', 'a') as never)).toBe(true);

    // 排队的帧与后续计时器都已被取消，不再产生刷新
    vi.advanceTimersByTime(5000);
    expect(forceUpdate).toHaveBeenCalledTimes(2);
  });

  it('dispose 后不再触发任何刷新且可安全重复调用', () => {
    const { forceUpdate, document } = makeFakeDocument();
    const service = new CanvasSimulationService();
    service.start(document as never);
    service.reset();
    service.dispose();
    service.dispose();
    vi.advanceTimersByTime(5000);
    expect(forceUpdate).not.toHaveBeenCalled();
    expect(service.isRunning()).toBe(false);
  });

  it('subscribe 的监听器在节点状态变化时收到通知，退订后不再通知', () => {
    const { document } = makeFakeDocument();
    const service = new CanvasSimulationService();
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);
    service.start(document as never);
    vi.advanceTimersByTime(16);
    const callsAfterStart = listener.mock.calls.length;
    expect(callsAfterStart).toBeGreaterThan(0);
    unsubscribe();
    vi.advanceTimersByTime(2000);
    expect(listener.mock.calls.length).toBe(callsAfterStart);
    service.reset();
  });
});
