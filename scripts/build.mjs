import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

function copyStaticAssets() {
  fs.mkdirSync(distDir, { recursive: true });
  fs.copyFileSync(
    path.join(rootDir, 'src', 'manifest.json'),
    path.join(distDir, 'manifest.json')
  );

  const srcIcons = path.join(rootDir, 'icons');
  const dstIcons = path.join(distDir, 'icons');
  fs.mkdirSync(dstIcons, { recursive: true });
  for (const f of fs.readdirSync(srcIcons)) {
    fs.copyFileSync(path.join(srcIcons, f), path.join(dstIcons, f));
  }
}

async function runBuild() {
  const start = Date.now();
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  console.log('[1/3] Building content script (IIFE with Shadow DOM Tailwind CSS)...');
  await build({
    root: rootDir,
    configFile: false,
    logLevel: 'warn',
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: false,
      minify: 'esbuild',
      target: 'chrome120',
      lib: {
        entry: path.join(rootDir, 'src', 'content.js'),
        name: 'SaktiSuitePro',
        formats: ['iife'],
        fileName: () => 'content.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  console.log('[2/3] Building MV3 background service worker...');
  await build({
    root: rootDir,
    configFile: false,
    logLevel: 'warn',
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: false,
      minify: 'esbuild',
      target: 'chrome120',
      lib: {
        entry: path.join(rootDir, 'src', 'background.js'),
        formats: ['es'],
        fileName: () => 'background.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  console.log('[3/3] Building Chrome Side Panel (sidepanel.html + sidepanel.js)...');
  await build({
    root: path.join(rootDir, 'src'),
    base: './',
    configFile: false,
    logLevel: 'warn',
    css: {
      postcss: rootDir,
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: false,
      minify: 'esbuild',
      target: 'chrome120',
      rollupOptions: {
        input: {
          sidepanel: path.join(rootDir, 'src', 'sidepanel.html'),
        },
        output: {
          entryFileNames: 'sidepanel.js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  });

  copyStaticAssets();

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log(`\nSAKTI Suite Pro built successfully to dist/ in ${elapsed}s`);
  const files = fs.readdirSync(distDir);
  for (const f of files) {
    const full = path.join(distDir, f);
    const stat = fs.statSync(full);
    if (stat.isFile()) {
      console.log(`  dist/${f} (${(stat.size / 1024).toFixed(1)} KB)`);
    }
  }
}

runBuild().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
