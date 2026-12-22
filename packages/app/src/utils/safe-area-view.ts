/**
 * 安全区视图计算
 *
 * 画布视口四周有浮动 UI 遮挡（编辑器顶部区域 Tab + 工具栏、底部图例；
 * viewer 顶部标题栏、底部工具条），初始定位与 FitView 都需要把内容放进
 * 「安全矩形」内，避免第一行 / 最后一行节点被盖住。
 *
 * 坐标语义与 FlowGram 一致：screen = world * zoom - scroll，
 * 即 scroll = world * zoom - screen。本文件保持纯函数（不触碰 DOM / FlowGram），
 * 便于单元测试；依赖编辑器实例的应用见 apply-safe-area-view.ts。
 */

/** 浮动 UI 遮挡范围（px） */
export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** 待展示内容的包围盒（世界坐标） */
export interface SafeAreaContentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 视口尺寸（px） */
export interface SafeAreaViewportSize {
  width: number;
  height: number;
}

export interface SafeAreaViewOptions {
  /** 缩放下限：适配结果低于该值时改用该值并按安全区左上角对齐 */
  minZoom: number;
}

export interface SafeAreaViewResult {
  zoom: number;
  scrollX: number;
  scrollY: number;
}

/** 编辑器的默认安全区：顶部区域 Tab（22–50px）+ 工具栏（64–108px），底部图例约 72px */
export const EDITOR_SAFE_AREA_INSETS: SafeAreaInsets = {
  top: 124,
  right: 16,
  bottom: 72,
  left: 16,
};

/**
 * viewer 的安全区：画布从 48px 的标题栏下方开始（安全区相对画布客户区计算，标题栏不在其内），
 * 顶部只留一点边距；底部图例与工具条约 72px
 */
export const VIEWER_SAFE_AREA_INSETS: SafeAreaInsets = {
  top: 24,
  right: 16,
  bottom: 72,
  left: 16,
};

/** 模块级当前安全区：由 Editor / Viewer 挂载时登记，FitView 等工具条工具读取 */
let currentSafeInsets: SafeAreaInsets = EDITOR_SAFE_AREA_INSETS;

/** 归一化安全区：缺省项回落编辑器默认值，负值按 0 处理 */
export function normalizeSafeAreaInsets(insets?: Partial<SafeAreaInsets>): SafeAreaInsets {
  return {
    top: Math.max(0, insets?.top ?? EDITOR_SAFE_AREA_INSETS.top),
    right: Math.max(0, insets?.right ?? EDITOR_SAFE_AREA_INSETS.right),
    bottom: Math.max(0, insets?.bottom ?? EDITOR_SAFE_AREA_INSETS.bottom),
    left: Math.max(0, insets?.left ?? EDITOR_SAFE_AREA_INSETS.left),
  };
}

/** 登记当前画布的安全区（编辑器 / viewer 各自挂载时调用） */
export function setSafeAreaInsets(insets: Partial<SafeAreaInsets>): void {
  currentSafeInsets = normalizeSafeAreaInsets(insets);
}

/** 读取当前画布的安全区（工具条工具在无 props 的场景下使用） */
export function getSafeAreaInsets(): SafeAreaInsets {
  return currentSafeInsets;
}

/**
 * 计算避开浮动 UI 的初始视图
 *
 * - 先按安全矩形（视口扣除 insets）适配内容，上限 1（不放大）
 * - 适配结果 >= minZoom：内容在安全矩形内居中
 * - 适配结果 < minZoom：改用 minZoom，并把内容左上角对齐安全矩形左上角，
 *   保证首行 / 首列完整可见（阅读档下限，文字不至于缩到不可读）
 *
 * @returns 应用顺序为先 updateZoom(zoom) 再 scroll({ scrollX, scrollY })
 */
export function computeSafeAreaView(
  content: SafeAreaContentRect,
  viewport: SafeAreaViewportSize,
  insets: SafeAreaInsets,
  options: SafeAreaViewOptions
): SafeAreaViewResult {
  const safeWidth = viewport.width - insets.left - insets.right;
  const safeHeight = viewport.height - insets.top - insets.bottom;
  // 零 / 负尺寸兜底（空画布、视口未就绪等）：保持默认视图，避免产生 NaN
  if (
    !(content.width > 0) ||
    !(content.height > 0) ||
    !(viewport.width > 0) ||
    !(viewport.height > 0) ||
    safeWidth <= 0 ||
    safeHeight <= 0
  ) {
    return { zoom: 1, scrollX: 0, scrollY: 0 };
  }
  const { minZoom } = options;
  // 适配缩放：撑满安全矩形，最大不超过 1
  const fittedZoom = Math.min(safeWidth / content.width, safeHeight / content.height, 1);
  if (fittedZoom >= minZoom) {
    // 在安全矩形内居中
    const screenLeft = insets.left + (safeWidth - content.width * fittedZoom) / 2;
    const screenTop = insets.top + (safeHeight - content.height * fittedZoom) / 2;
    return {
      zoom: fittedZoom,
      scrollX: content.x * fittedZoom - screenLeft,
      scrollY: content.y * fittedZoom - screenTop,
    };
  }
  // 阅读档下限：用 minZoom 展示，内容左上角对齐安全矩形左上角
  return {
    zoom: minZoom,
    scrollX: content.x * minZoom - insets.left,
    scrollY: content.y * minZoom - insets.top,
  };
}
