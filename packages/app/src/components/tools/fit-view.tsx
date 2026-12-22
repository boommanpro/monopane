/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { useClientContext } from '@flowgram.ai/free-layout-editor';
import { IconButton, Tooltip } from '@douyinfe/semi-ui';
import { IconExpand } from '@douyinfe/semi-icons';

import { applySafeAreaView } from '../../utils';

export const FitView = () => {
  const ctx = useClientContext();
  return (
    <Tooltip content="适配视图">
      <IconButton
        icon={<IconExpand />}
        type="tertiary"
        theme="borderless"
        aria-label="适配视图"
        onClick={() => void applySafeAreaView(ctx)}
      />
    </Tooltip>
  );
};
