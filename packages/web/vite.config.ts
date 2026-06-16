import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/arcane-duel-game-prototype/' : '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@arcane-duel/core': path.resolve(__dirname, '../core/src/index.ts'),
    },
  },
  server: {
    port: 5173,
  },
}));
