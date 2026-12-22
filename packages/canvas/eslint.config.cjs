/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

// 该包为 `"type": "module"`，ESLint 配置文件需用 .cjs 扩展名才能使用 require/__dirname
const { defineFlatConfig } = require('@flowgram.ai/eslint-config');

const config = defineFlatConfig({
  preset: 'node',
  packageRoot: __dirname,
  rules: {
    'no-console': 'off',
  },
});

// 格式统一由根目录的 `prettier --check` 把关（预设内嵌的 Prettier 2 与仓库的 Prettier 3 不一致）；
// 预设的 overrides 会覆盖传入的 rules，所以追加在配置数组末尾。
module.exports = [...config, { rules: { 'prettier/prettier': 'off' } }];
