/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

const { defineFlatConfig } = require('@flowgram.ai/eslint-config');

const config = defineFlatConfig({
  preset: 'web',
  packageRoot: __dirname,
  rules: {
    'no-console': 'off',
    'react/prop-types': 'off',
  },
  settings: {
    react: {
      version: 'detect',
    },
    // workspace 包在 lint 阶段尚未构建出 dist，按内置模块处理以免误报 no-unresolved
    'import/core-modules': ['@monopane/canvas'],
  },
});

// 格式统一由根目录的 `prettier --check` 把关：预设自带的 prettier/prettier 规则绑定的是
// @flowgram.ai/eslint-config 内嵌的 Prettier 2，与仓库使用的 Prettier 3 结论不一致。
// 预设对 TS/JS 文件的 overrides 会覆盖上面传入的 rules，所以必须追加在配置数组末尾。
module.exports = [...config, { rules: { 'prettier/prettier': 'off' } }];
