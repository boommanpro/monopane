/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { createRoot } from 'react-dom/client';
import { unstableSetCreateRoot } from '@flowgram.ai/form-materials';

import { getLocale, t } from './i18n';
import { Editor } from './editor';

/**
 * React 18/19 polyfill for form-materials
 */
unstableSetCreateRoot(createRoot);

// 构建期写入的 <title> 是中文；界面语言为英文时在运行期换成英文标题
if (getLocale() === 'en-US') {
  document.title = t('monopane · 项目文档画布');
}

const app = createRoot(document.getElementById('root')!);

app.render(<Editor />);
