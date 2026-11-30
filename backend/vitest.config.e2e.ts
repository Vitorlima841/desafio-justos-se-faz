import { defineConfig } from 'vitest/config';
import { VARIAVEIS_TESTE } from './test/apoio/ambiente-teste.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    setupFiles: ['reflect-metadata'],
    globalSetup: ['./test/apoio/preparar-banco.ts'],
    env: VARIAVEIS_TESTE,
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
