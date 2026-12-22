/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { pluginReact } from '@rsbuild/plugin-react';
import { pluginLess } from '@rsbuild/plugin-less';
import { defineConfig } from '@rsbuild/core';

/**
 * MODE=viewer 时构建只读 viewer，产物用于生成单体 HTML 导出模板
 */
const isViewer = process.env.MODE === 'viewer';

/**
 * 部署根路径。GitHub Pages 的项目站点挂在 /<repo>/ 下，CI 会传入 /monopane/。
 * 本地开发与预览保持默认的 / 即可。
 */
const assetPrefix = process.env.ASSET_PREFIX?.trim() || '/';

/**
 * 只读预览部署在 <assetPrefix>viewer/ 下，因此需要独立前缀，
 * 否则两套产物的 static/ 目录会互相覆盖。
 * 本地（assetPrefix 为 /）保持根路径，便于直接预览 dist-viewer。
 */
const viewerAssetPrefix = assetPrefix === '/' ? '/' : `${assetPrefix.replace(/\/?$/, '/')}viewer/`;

/**
 * SEO / 分享元信息：GitHub Pages 项目站点的线上地址（og:url 等使用绝对 URL）
 */
const SITE_BASE_URL = 'https://boommanpro.github.io/monopane';

/** 品牌标题：viewer 入口额外标注只读预览 */
const BRAND_TITLE = isViewer ? 'monopane · 项目文档画布 · 只读预览' : 'monopane · 项目文档画布';

/** 页面描述（<meta name="description"> / og:description / twitter:description 共用） */
const META_DESCRIPTION =
  '把代码仓库、网站或产品文档解析成一张项目文档画布：数据库、架构、代码流程、运行逻辑、时序图与数据流图，浏览器内编辑、只读预览与离线分享。';

/** og:url：编辑器部署在站点根，viewer 部署在 viewer/ 子路径 */
const PAGE_URL = isViewer ? `${SITE_BASE_URL}/viewer/` : `${SITE_BASE_URL}/`;

export default defineConfig({
  plugins: [pluginReact(), pluginLess()],
  source: {
    entry: {
      index: isViewer ? './src/app-viewer.tsx' : './src/app.tsx',
    },
    /**
     * support inversify @injectable() and @inject decorators
     */
    decorators: {
      version: 'legacy',
    },
  },
  html: {
    /**
     * 页面模板：lang/description/OG/Twitter meta/favicon 都在这个文件里，
     * 占位符经 templateParameters 按入口注入
     */
    template: './index.html',
    /**
     * 单文件产物：模板生成脚本需要按固定文件名定位 JS / CSS
     */
    ...(isViewer ? { inject: 'body' as const } : {}),
    /**
     * 模板占位符（见 index.html）：构建期替换为纯静态 meta 标签，
     * 不影响 viewer 模板生成脚本对产物 HTML 的内联处理
     */
    templateParameters: (defaultParameters: Record<string, unknown>) => ({
      ...defaultParameters,
      htmlTitle: BRAND_TITLE,
      metaDescription: META_DESCRIPTION,
      pageUrl: PAGE_URL,
    }),
  },
  output: isViewer
    ? {
        /**
         * viewer 产物不带 hash，便于模板生成脚本按文件名内联
         */
        filenameHash: false,
        assetPrefix: viewerAssetPrefix,
        /**
         * 与编辑器产物隔离，避免互相覆盖
         */
        distPath: {
          root: 'dist-viewer',
        },
      }
    : {
        assetPrefix,
      },
  tools: {
    rspack: {
      /**
       * ignore warnings from @coze-editor/editor/language-typescript
       */
      ignoreWarnings: [/Critical dependency: the request of a dependency is an expression/],
    },
  },
});
