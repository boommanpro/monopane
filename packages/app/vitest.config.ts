import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

/**
 * 应用包单元测试
 *
 * - environment 用 jsdom：storage / area-view store 依赖 localStorage 与 window.location
 * - @monopane/canvas 直接指向 workspace 源码，测试不依赖其构建产物 dist
 */
export default defineConfig({
  resolve: {
    alias: {
      '@monopane/canvas': fileURLToPath(new URL('../canvas/src/index.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
