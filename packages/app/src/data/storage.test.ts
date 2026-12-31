/**
 * 画布文档持久化与自动暂存 flush 注册表的单测
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  flushCanvasSave,
  getDefaultCanvasDocument,
  loadCanvasDocument,
  registerCanvasSaveFlush,
  saveCanvasDocument,
} from './storage';

const STORAGE_KEY = 'monopane-canvas-doc-v1';

/** 一份最小的合法画布文档 */
const SAMPLE_DOC = {
  nodes: [{ id: 'n1', type: 'flow-start', meta: { position: { x: 0, y: 0 } }, data: {} }],
  edges: [],
};

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('saveCanvasDocument / loadCanvasDocument', () => {
  it('保存后能原样读回（含 schemaVersion 包装）', () => {
    saveCanvasDocument(SAMPLE_DOC);
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '');
    expect(raw.schemaVersion).toMatch(/^1\./);
    expect(loadCanvasDocument()).toEqual(SAMPLE_DOC);
  });

  it('浏览器禁止读取时回退内置示例，不尝试删除已有画布', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => {
      throw new DOMException('access denied', 'SecurityError');
    });
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
    expect(loadCanvasDocument()).toEqual(getDefaultCanvasDocument());
    expect(removeItem).not.toHaveBeenCalled();
  });

  it('损坏的缓存无法删除时仍能加载内置示例', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('access denied', 'SecurityError');
    });
    expect(loadCanvasDocument()).toEqual(getDefaultCanvasDocument());
  });

  it('缓存损坏（非法 JSON）时回退内置示例并清掉缓存', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    const doc = loadCanvasDocument();
    expect(doc).toEqual(getDefaultCanvasDocument());
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('schemaVersion 主版本不兼容时回退内置示例并清掉缓存', () => {
    const future = JSON.stringify({
      schemaVersion: '2.0',
      nodes: SAMPLE_DOC.nodes,
      edges: [],
    });
    localStorage.setItem(STORAGE_KEY, future);
    expect(loadCanvasDocument()).toEqual(getDefaultCanvasDocument());
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('结构不合法（缺 nodes）时同样回退并清缓存', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: '1.1', edges: [] }));
    expect(loadCanvasDocument()).toEqual(getDefaultCanvasDocument());
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('内置示例是深拷贝：修改返回值不影响下一次调用', () => {
    const first = getDefaultCanvasDocument();
    first.nodes.push({ id: 'hacked', type: 'flow-step', meta: {}, data: {} });
    const second = getDefaultCanvasDocument();
    expect(second.nodes.some((node) => node.id === 'hacked')).toBe(false);
  });

  it('localStorage 写入失败（超配额等）时静默忽略，不影响调用方', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    });
    expect(() => saveCanvasDocument(SAMPLE_DOC)).not.toThrow();
    expect(setItem).toHaveBeenCalled();
  });
});

describe('registerCanvasSaveFlush / flushCanvasSave', () => {
  it('flush 调用当前注册的保存器', () => {
    const saver = vi.fn();
    registerCanvasSaveFlush(saver);
    flushCanvasSave();
    expect(saver).toHaveBeenCalledTimes(1);
  });

  it('重复调用 flush 每次都会触发注册的保存器', () => {
    const saver = vi.fn();
    registerCanvasSaveFlush(saver);
    flushCanvasSave();
    flushCanvasSave();
    expect(saver).toHaveBeenCalledTimes(2);
  });

  it('传 null 注销后 flush 变为空操作', () => {
    const saver = vi.fn();
    registerCanvasSaveFlush(saver);
    registerCanvasSaveFlush(null);
    flushCanvasSave();
    expect(saver).not.toHaveBeenCalled();
  });

  it('新注册替换旧注册', () => {
    const oldSaver = vi.fn();
    const newSaver = vi.fn();
    registerCanvasSaveFlush(oldSaver);
    registerCanvasSaveFlush(newSaver);
    flushCanvasSave();
    expect(oldSaver).not.toHaveBeenCalled();
    expect(newSaver).toHaveBeenCalledTimes(1);
    registerCanvasSaveFlush(null);
  });
});
