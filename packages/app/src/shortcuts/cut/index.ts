/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import {
  FreeLayoutPluginContext,
  PlaygroundConfigEntity,
  ShortcutsHandler,
} from '@flowgram.ai/free-layout-editor';

import { DeleteShortcut } from '../delete';
import { CopyShortcut } from '../copy';
import { FlowCommandId } from '../constants';

/**
 * 剪切快捷键：先按 CopyShortcut 的方式把当前选中内容写入剪贴板，
 * 再按 DeleteShortcut 的方式删除选中的节点 / 连线。
 * 只读模式、选中文字或没有可剪切的节点时整体不生效（不会执行删除）。
 */
export class CutShortcut implements ShortcutsHandler {
  public commandId = FlowCommandId.CUT;

  public commandDetail: ShortcutsHandler['commandDetail'] = {
    label: 'Cut',
  };

  public shortcuts = ['meta x', 'ctrl x'];

  private playgroundConfig: PlaygroundConfigEntity;

  private copyShortcut: CopyShortcut;

  private deleteShortcut: DeleteShortcut;

  constructor(context: FreeLayoutPluginContext) {
    this.playgroundConfig = context.playground.config;
    this.copyShortcut = new CopyShortcut(context);
    this.deleteShortcut = new DeleteShortcut(context);
    this.execute = this.execute.bind(this);
  }

  /**
   * execute cut operation - 执行剪切操作
   */
  public async execute(): Promise<void> {
    if (this.readonly || this.hasSelectedText()) {
      return;
    }
    // 复用 CopyShortcut 的转换逻辑：起终点节点 / copyDisable 节点会被过滤掉，
    // 过滤后没有可剪切的节点（未选中或只选中了不可复制节点）时整体不生效
    const data = this.copyShortcut.toClipboardData();
    if (data.json.nodes.length === 0) {
      return;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(data));
    } catch (err) {
      console.error('Failed to write text: ', err);
      // 写入剪贴板失败时不能删掉选中内容，避免用户丢失数据
      return;
    }
    await this.deleteShortcut.execute();
  }

  /**
   * readonly - 是否只读
   */
  private get readonly(): boolean {
    return this.playgroundConfig.readonly;
  }

  /**
   * has selected text - 是否有文字被选中（此时不劫持剪切）
   */
  private hasSelectedText(): boolean {
    return Boolean(window.getSelection()?.toString());
  }
}
