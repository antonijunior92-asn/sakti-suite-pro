import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootProject = path.resolve(__dirname, '..');

export default defineConfig({
  root: __dirname,
  base: '/',
  publicDir: path.join(__dirname, 'public'),
  css: {
    postcss: rootProject,
  },
  resolve: {
    alias: {
      '@src': path.join(rootProject, 'src'),
    },
  },
  build: {
    outDir: path.join(__dirname, 'dist'),
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    minify: 'esbuild',
  },
});
