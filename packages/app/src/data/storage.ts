/**
 * 画布文档的浏览器端持久化
 *
 * 校验与序列化逻辑在 `@monopane/canvas`（框架无关，可在 Node 侧复用），
 * 本文件只负责 localStorage 读写与内置示例的深拷贝。
 */

import { defaultCanvasData, validateCanvasFile, wrapCanvasFile } from '@monopane/canvas';

import type { FlowDocumentJSON } from '../typings';

const STORAGE_KEY = 'monopane-canvas-doc-v1';

/**
 * 内置示例画布（深拷贝，避免被编辑污染）
 *
 * 示例数据来自框架无关的 canvas 包，这里是跨包的类型边界。
 */
export function getDefaultCanvasDocument(): FlowDocumentJSON {
  return JSON.parse(JSON.stringify(defaultCanvasData)) as FlowDocumentJSON;
}

/**
 * 读取画布文档：优先 localStorage 缓存，缓存损坏时回退内置示例
 */
export function loadCanvasDocument(): FlowDocumentJSON {
  let cached: string | null = null;
  try {
    cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      const result = validateCanvasFile(JSON.parse(cached));
      if (result.ok) {
        return result.document as FlowDocumentJSON;
      }
    }
  } catch {
    // 存储不可用或 JSON 解析失败时回退内置示例。
  }
  // 只有实际读到无效数据才清缓存，读取受限不代表画布损坏。
  if (cached) clearCanvasDocument();
  return getDefaultCanvasDocument();
}

/**
 * 暂存画布文档
 */
export function saveCanvasDocument(document: FlowDocumentJSON): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wrapCanvasFile(document)));
  } catch {
    // 忽略本地暂存失败（隐私模式、超配额等），不影响编辑
  }
}

/**
 * 清除本地暂存
 */
export function clearCanvasDocument(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 浏览器禁止删除时，仍允许在内存中使用画布。
  }
}

/**
 * 自动暂存的补存（flush）注册表
 *
 * 自动暂存是 1 秒防抖的（见 hooks/use-editor-props），页面关闭 / 隐藏、
 * 替换文档、切换分区视图前需要立即落盘，否则最后一瞬的编辑会丢失。
 * 这里用可替换的回调解耦：hook 负责注册最新一次防抖保存器的 flush，
 * 工具栏 / 分区 store 只管调用，不感知防抖细节。
 */

let registeredFlush: (() => void) | null = null;

/** 注册 / 注销当前防抖保存器的 flush（传 null 表示注销） */
export function registerCanvasSaveFlush(flush: (() => void) | null): void {
  registeredFlush = flush;
}

/** 立即执行尚未落盘的自动暂存（无注册者时为空操作） */
export function flushCanvasSave(): void {
  registeredFlush?.();
}
