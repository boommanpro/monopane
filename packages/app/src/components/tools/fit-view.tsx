/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { useClientContext } from '@flowgram.ai/free-layout-editor';
import { IconButton, Tooltip } from '@douyinfe/semi-ui';
import { IconExpand } from '@douyinfe/semi-icons';

import { applySafeAreaView } from '../../utils';
import { t } from '../../i18n';

export const FitView = () => {
  const ctx = useClientContext();
  return (
    <Tooltip content={t('适配视图')}>
      <IconButton
        icon={<IconExpand />}
        type="tertiary"
        theme="borderless"
        aria-label={t('适配视图')}
        onClick={() => void applySafeAreaView(ctx)}
      />
    </Tooltip>
  );
};
