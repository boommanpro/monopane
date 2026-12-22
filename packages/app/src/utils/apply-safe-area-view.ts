/**
 * 把画布视口定位到避开浮动 UI 的「安全区」内
 *
 * 初始定位（onAllLayersRendered）与 FitView 工具共用：
 * 内容取全部节点 bounds 的并集，视口取画布客户区，
 * 缩放与滚动由纯函数 computeSafeAreaView 计算。
 */

import {
  FlowNodeBaseType,
  TransformData,
  type FreeLayoutPluginContext,
} from '@flowgram.ai/free-layout-editor';

import { GROUP_PADDING } from '../nodes/group';
import { computeSafeAreaView, getSafeAreaInsets, type SafeAreaInsets } from './safe-area-view';

/**
 * 阅读档下限：适配缩放低于这个值时文字已不可读，
 * 初始定位宁可对齐内容左上角裁掉尾部，也不把整张画布缩成标题
 */
export const READING_FLOOR_ZOOM = 0.6;

/** FitView 的缩放下限：用户主动要看全貌，可以缩得更小，但同样不至于缩成一片 */
export const SAFE_AREA_MIN_ZOOM = 0.25;

export interface ApplySafeAreaViewOptions {
  /**
   * 缩放下限：适配结果低于它时改用该值，并把内容左上角对齐安全矩形左上角。
   * 初始定位传 READING_FLOOR_ZOOM，FitView 用默认的 SAFE_AREA_MIN_ZOOM
   */
  minZoom?: number;
}

/**
 * 计算并应用安全区视图
 * @returns 是否完成定位（空画布 / 视口未就绪时返回 false，调用方可继续深链定位）
 */
export async function applySafeAreaView(
  ctx: FreeLayoutPluginContext,
  insets: SafeAreaInsets = getSafeAreaInsets(),
  options: ApplySafeAreaViewOptions = {}
): Promise<boolean> {
  const nodes = ctx.document.getAllNodes();
  const boundsList = nodes
    .map((node) => node.getData(TransformData)?.bounds)
    .filter((bounds) => !!bounds && bounds.width > 0 && bounds.height > 0);
  // 空画布（所有节点都没有有效 bounds）没有可适配的内容
  if (boundsList.length === 0) {
    return false;
  }
  const enlarged = boundsList[0].clone();
  boundsList.slice(1).forEach((bounds) => enlarged.enlarge(bounds));
  // 区域容器的外框比子节点多出一圈内边距（标题栏、阶段轴画在这里）：
  // 容器节点的 bounds 只含子节点并集，需要按注册表里的内边距把它补上
  if (nodes.some((node) => node.flowNodeType === FlowNodeBaseType.GROUP)) {
    enlarged.x -= GROUP_PADDING.left;
    enlarged.y -= GROUP_PADDING.top;
    enlarged.width += GROUP_PADDING.left + GROUP_PADDING.right;
    enlarged.height += GROUP_PADDING.top + GROUP_PADDING.bottom;
  }
  const clientBounds = ctx.playground.config.getClientBounds();
  const view = computeSafeAreaView(
    { x: enlarged.x, y: enlarged.y, width: enlarged.width, height: enlarged.height },
    { width: clientBounds.width, height: clientBounds.height },
    insets,
    { minZoom: options.minZoom ?? SAFE_AREA_MIN_ZOOM }
  );
  // 先设缩放再滚动，scroll 依赖最终 zoom 下的换算结果
  ctx.playground.config.updateZoom(view.zoom, false);
  await ctx.playground.config.scroll({ scrollX: view.scrollX, scrollY: view.scrollY }, false);
  return true;
}
