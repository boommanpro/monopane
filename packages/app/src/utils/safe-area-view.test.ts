/**
 * 安全区视图计算的单测
 */

import { describe, expect, it } from 'vitest';

import {
  computeSafeAreaView,
  EDITOR_SAFE_AREA_INSETS,
  VIEWER_SAFE_AREA_INSETS,
  normalizeSafeAreaInsets,
} from './safe-area-view';

const VIEWPORT = { width: 1200, height: 900 };

/** 编辑器 insets 下的安全矩形：1168 x 704，左上角 (16, 124) */
const INSETS = EDITOR_SAFE_AREA_INSETS;

describe('computeSafeAreaView', () => {
  it('适配缩放落在 [minZoom, 1] 时在安全矩形内居中', () => {
    // fitted = min(1168/1000, 704/800, 1) = 0.88
    const view = computeSafeAreaView({ x: 0, y: 0, width: 1000, height: 800 }, VIEWPORT, INSETS, {
      minZoom: 0.25,
    });
    expect(view.zoom).toBeCloseTo(0.88);
    // 内容左上角应落在 (16 + (1168 - 880) / 2, 124) = (160, 124)
    expect(view.scrollX).toBeCloseTo(-160);
    expect(view.scrollY).toBeCloseTo(-124);
  });

  it('内容偏离原点时按 content.x/y 平移滚动量', () => {
    const view = computeSafeAreaView(
      { x: -300, y: 200, width: 1000, height: 800 },
      VIEWPORT,
      INSETS,
      { minZoom: 0.25 }
    );
    expect(view.zoom).toBeCloseTo(0.88);
    expect(view.scrollX).toBeCloseTo(-300 * 0.88 - 160);
    expect(view.scrollY).toBeCloseTo(200 * 0.88 - 124);
  });

  it('适配结果低于 minZoom 时用 minZoom 并对齐安全矩形左上角', () => {
    // fitted = min(1168/5000, 704/4000) = 0.176 < 0.25
    const view = computeSafeAreaView({ x: 0, y: 0, width: 5000, height: 4000 }, VIEWPORT, INSETS, {
      minZoom: 0.25,
    });
    expect(view.zoom).toBe(0.25);
    // 内容左上角对齐 (16, 124)
    expect(view.scrollX).toBeCloseTo(-16);
    expect(view.scrollY).toBeCloseTo(-124);
  });

  it('适配结果低于 minZoom 时同样按 content.x/y 平移', () => {
    const view = computeSafeAreaView(
      { x: -300, y: 200, width: 5000, height: 4000 },
      VIEWPORT,
      INSETS,
      { minZoom: 0.25 }
    );
    expect(view.zoom).toBe(0.25);
    expect(view.scrollX).toBeCloseTo(-300 * 0.25 - 16);
    expect(view.scrollY).toBeCloseTo(200 * 0.25 - 124);
  });

  it('小内容不会被放大：缩放钳制到 1 并居中', () => {
    const view = computeSafeAreaView({ x: 0, y: 0, width: 100, height: 100 }, VIEWPORT, INSETS, {
      minZoom: 0.25,
    });
    expect(view.zoom).toBe(1);
    expect(view.scrollX).toBeCloseTo(-(16 + (1168 - 100) / 2));
    expect(view.scrollY).toBeCloseTo(-(124 + (704 - 100) / 2));
  });

  it('零尺寸内容返回兜底视图，不产生 NaN', () => {
    expect(
      computeSafeAreaView({ x: 0, y: 0, width: 0, height: 100 }, VIEWPORT, INSETS, {
        minZoom: 0.25,
      })
    ).toEqual({ zoom: 1, scrollX: 0, scrollY: 0 });
    expect(
      computeSafeAreaView({ x: 0, y: 0, width: 100, height: -1 }, VIEWPORT, INSETS, {
        minZoom: 0.25,
      })
    ).toEqual({ zoom: 1, scrollX: 0, scrollY: 0 });
  });

  it('视口或安全矩形非法时返回兜底视图', () => {
    expect(
      computeSafeAreaView(
        { x: 0, y: 0, width: 100, height: 100 },
        { width: 0, height: 900 },
        INSETS,
        { minZoom: 0.25 }
      )
    ).toEqual({ zoom: 1, scrollX: 0, scrollY: 0 });
    // insets 大于视口（安全矩形为负）同样兜底
    expect(
      computeSafeAreaView(
        { x: 0, y: 0, width: 100, height: 100 },
        { width: 100, height: 100 },
        INSETS,
        { minZoom: 0.25 }
      )
    ).toEqual({ zoom: 1, scrollX: 0, scrollY: 0 });
  });

  it('viewer insets 顶部遮挡更小：同样内容可容纳更高缩放', () => {
    // 编辑器安全高度 704，viewer 安全高度 900 - 24 - 72 = 804
    const editorView = computeSafeAreaView(
      { x: 0, y: 0, width: 1000, height: 900 },
      VIEWPORT,
      EDITOR_SAFE_AREA_INSETS,
      { minZoom: 0.25 }
    );
    const viewerView = computeSafeAreaView(
      { x: 0, y: 0, width: 1000, height: 900 },
      VIEWPORT,
      VIEWER_SAFE_AREA_INSETS,
      { minZoom: 0.25 }
    );
    expect(editorView.zoom).toBeCloseTo(704 / 900);
    expect(viewerView.zoom).toBeCloseTo(804 / 900);
    expect(viewerView.zoom).toBeGreaterThan(editorView.zoom);
  });

  it('normalizeSafeAreaInsets 兜底缺省项并钳制负值', () => {
    expect(normalizeSafeAreaInsets()).toEqual(EDITOR_SAFE_AREA_INSETS);
    expect(normalizeSafeAreaInsets({ top: -5, left: 20 })).toEqual({
      top: 0,
      right: EDITOR_SAFE_AREA_INSETS.right,
      bottom: EDITOR_SAFE_AREA_INSETS.bottom,
      left: 20,
    });
  });
});
