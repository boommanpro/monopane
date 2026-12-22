/**
 * 只读 viewer 入口（用于生成单体 HTML 导出的模板）
 */

import { createRoot } from 'react-dom/client';
import { unstableSetCreateRoot } from '@flowgram.ai/form-materials';

import { Viewer } from './viewer';
import { getLocale, t } from './i18n';

unstableSetCreateRoot(createRoot);

// 构建期写入的 <title> 是中文；界面语言为英文时在运行期换成英文标题
if (getLocale() === 'en-US') {
  document.title = t('monopane · 项目文档画布 · 只读预览');
}

const app = createRoot(document.getElementById('root')!);

app.render(<Viewer />);
