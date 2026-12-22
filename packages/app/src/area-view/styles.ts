/**
 * 内容类型 Tab 栏样式（右上角）
 */

import styled from 'styled-components';

export const AreaTabsWrap = styled.div`
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 19;
  pointer-events: none;
  /* 贴着视口右侧 16px 摆放，最宽到左侧 16px 为止，超出部分横向滚动。
     必须用视口单位：编辑器里它位于一个由内容撑开的弹性容器内，百分比会循环依赖，
     导致栏宽永远比内容窄一截（最后一个 tab 被裁掉） */
  max-width: calc(100vw - 32px);
`;

export const AreaTabsBar = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  height: 38px;
  max-width: 100%;
  padding: 0 4px;
  overflow-x: auto;
  background-color: var(--mp-toolbar-bg);
  border: 1px solid var(--mp-toolbar-border);
  border-radius: 10px;
  box-shadow: var(--mp-card-shadow);
  pointer-events: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

export const AreaTabButton = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border: none;
  border-radius: 7px;
  background: ${(props) =>
    props.$active
      ? 'color-mix(in srgb, var(--g-workflow-line-color-default) 10%, transparent)'
      : 'transparent'};
  color: ${(props) =>
    props.$active
      ? 'var(--mp-card-title)'
      : 'color-mix(in srgb, var(--mp-card-title) 65%, transparent)'};
  font-size: 13px;
  font-weight: ${(props) => (props.$active ? 600 : 400)};
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease;

  &:hover {
    background-color: color-mix(in srgb, var(--mp-card-title) 5%, transparent);
  }
`;

export const AreaTabDot = styled.span<{ $color: string }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: ${(props) => props.$color};
`;
