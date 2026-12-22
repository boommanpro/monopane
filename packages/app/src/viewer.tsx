/**
 * 只读画布预览
 *
 * 两种使用方式：
 * 1. `MODE=viewer` 构建出的 viewer 页面（单体 HTML 导出的模板）
 * 2. 页面中通过 window.__CANVAS_DATA__ 注入数据，未注入时回退内置示例
 */

import { useMemo } from 'react';

import { validateCanvasFile } from '@monopane/canvas';

import { DockedPanelLayer } from '@flowgram.ai/panel-manager-plugin';
import { EditorRenderer, FreeLayoutEditorProvider } from '@flowgram.ai/free-layout-editor';

import '@flowgram.ai/free-layout-editor/index.css';
import './styles/index.css';
import { VIEWER_SAFE_AREA_INSETS } from './utils/safe-area-view';
import type { FlowDocumentJSON } from './typings';
import { ViewerTools } from './toolbar/viewer-tools';
import { themeStore } from './theme';
import { nodeRegistries } from './nodes';
import { useEditorProps } from './hooks';
import { getDefaultCanvasDocument } from './data/storage';
import { CanvasOverlays, ViewerHeader } from './components';
import { AreaTabs, areaViewStore, resolveAreaIdFromUrl, useAreaView } from './area-view';

function resolveInitialData(): FlowDocumentJSON {
  const injected = window.__CANVAS_DATA__;
  if (injected) {
    const result = validateCanvasFile(injected);
    if (result.ok) {
      return result.document;
    }
    console.warn('[canvas-viewer] 注入的画布数据不合法，已回退内置示例：', result.message);
  }
  return getDefaultCanvasDocument();
}

/** 首次加载：应用持久化的主题预设（含跟随系统模式） */
themeStore.init();

/** 首次加载：初始化分区视图状态（模块加载时执行一次，避免渲染期副作用） */
areaViewStore.resetWith(resolveInitialData(), resolveAreaIdFromUrl() ?? undefined);

export const Viewer = () => {
  // 与编辑器一致的分区视图逻辑：只读模式下同样按内容类型分页展示
  const { viewVersion, tabs, activeKey } = useAreaView();
  const viewData = useMemo(() => areaViewStore.getViewDocument(), [viewVersion]);
  const editorProps = useEditorProps(viewData, nodeRegistries, {
    readonly: true,
    layerChildren: <ViewerTools />,
    // viewer 的浮动 UI 更矮：顶部 48px 标题栏（含余量 64px），底部工具条约 72px
    safeInsets: VIEWER_SAFE_AREA_INSETS,
  });

  // 顶部标题栏：活跃区域名 + 当前视图规模
  const activeTitle = tabs.find((tab) => tab.key === activeKey)?.title ?? '项目文档画布';
  const meta = `${viewData.nodes.length} 节点 · ${viewData.edges.length} 连线`;

  return (
    <FreeLayoutEditorProvider key={`canvas-${viewVersion}`} {...editorProps}>
      <div className="demo-container mp-viewer">
        <ViewerHeader
          title={activeTitle}
          meta={meta}
          center={
            <div className="mp-header-tabs">
              <AreaTabs />
            </div>
          }
        />
        <CanvasOverlays readonly />
        <div className="mp-editor-area">
          <DockedPanelLayer>
            <EditorRenderer className="demo-editor" />
          </DockedPanelLayer>
        </div>
      </div>
    </FreeLayoutEditorProvider>
  );
};
