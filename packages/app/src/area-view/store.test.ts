/**
 * 分区视图 store 的单测：切换视图 / 合并时不丢其他区域的节点
 */

import { beforeEach, describe, expect, it } from 'vitest';

import { AreaViewStore } from './store';

/** 两个区域、各挂一个子节点的最小文档 */
function makeTwoAreaDocument() {
  return {
    nodes: [
      {
        id: 'group-db',
        type: 'group',
        meta: { position: { x: 0, y: 0 } },
        data: { title: '数据库', blockIDs: ['t1'] },
      },
      {
        id: 't1',
        type: 'db-table',
        meta: { position: { x: 0, y: 0 } },
        data: { title: 'users' },
      },
      {
        id: 'group-flow',
        type: 'group',
        meta: { position: { x: 800, y: 0 } },
        data: { title: '流程', blockIDs: ['f1'] },
      },
      {
        id: 'f1',
        type: 'flow-start',
        meta: { position: { x: 800, y: 0 } },
        data: {},
      },
    ],
    edges: [],
  };
}

beforeEach(() => {
  // switchView 默认会写 URL hash，测试间清理
  window.location.hash = '';
});

describe('AreaViewStore', () => {
  it('resetWith 初始化为首个有内容的区域视图', () => {
    const store = new AreaViewStore();
    store.resetWith(makeTwoAreaDocument());
    const snapshot = store.getSnapshot();
    expect(snapshot.tabs.map((tab) => tab.key)).toEqual(['group-db', 'group-flow']);
    expect(snapshot.activeKey).toBe('group-db');
    const view = store.getViewDocument();
    expect(view.nodes.some((node) => node.id === 't1')).toBe(true);
    expect(view.nodes.some((node) => node.id === 'f1')).toBe(false);
  });

  it('switchView 切换到目标区域并只保留该区域内容', () => {
    const store = new AreaViewStore();
    store.resetWith(makeTwoAreaDocument());
    const current = store.getViewDocument();
    const switched = store.switchView('group-flow', current);
    expect(switched).not.toBeNull();
    expect(store.getSnapshot().activeKey).toBe('group-flow');
    const view = store.getViewDocument();
    expect(view.nodes.some((node) => node.id === 'f1')).toBe(true);
    expect(view.nodes.some((node) => node.id === 't1')).toBe(false);
    // 切换会推进 viewVersion（画布整体重建）
    expect(store.getSnapshot().viewVersion).toBeGreaterThan(1);
  });

  it('同一区域重复切换返回 null', () => {
    const store = new AreaViewStore();
    store.resetWith(makeTwoAreaDocument());
    expect(store.switchView('group-db', store.getViewDocument())).toBeNull();
  });

  it('mergeCurrentView 把当前视图写回完整文档且不丢其他区域节点', () => {
    const store = new AreaViewStore();
    store.resetWith(makeTwoAreaDocument());
    const dbView = store.getViewDocument();
    // 在数据库区域视图里改名，模拟编辑
    const edited = {
      ...dbView,
      nodes: dbView.nodes.map((node) =>
        node.id === 't1' ? { ...node, data: { ...node.data, title: 'members' } } : node
      ),
    };
    store.switchView('group-flow', edited);
    const flowView = store.getViewDocument();
    const merged = store.mergeCurrentView(flowView);
    // 其他区域（group-db + t1）原样保留
    expect(merged.nodes.some((node) => node.id === 'group-db')).toBe(true);
    expect(merged.nodes.some((node) => node.id === 't1')).toBe(true);
    // 当前区域内容也在
    expect(merged.nodes.some((node) => node.id === 'group-flow')).toBe(true);
    expect(merged.nodes.some((node) => node.id === 'f1')).toBe(true);
    // 编辑结果写回了完整文档
    const t1 = merged.nodes.find((node) => node.id === 't1');
    expect(t1?.data?.title).toBe('members');
  });

  it('resetWith 后 canRun 跟随当前视图内容', () => {
    const store = new AreaViewStore();
    store.resetWith(makeTwoAreaDocument());
    // 当前视图是 group-db（无 flow-start）
    expect(store.getSnapshot().canRun).toBe(false);
    store.switchView('group-flow', store.getViewDocument());
    expect(store.getSnapshot().canRun).toBe(true);
  });
});
