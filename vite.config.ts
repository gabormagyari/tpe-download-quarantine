import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { resolve } from 'path';
import { readFileSync } from 'fs';

const variant = process.env.EXTENSION_VARIANT || 'standard';
const manifestFile = variant === 'enterprise'
  ? './manifest.enterprise.json'
  : './manifest.standard.json';

const manifest = JSON.parse(readFileSync(manifestFile, 'utf-8'));

export default defineConfig({
  plugins: [
    crx({ manifest }),
  ],
  define: {
    __EXTENSION_VARIANT__: JSON.stringify(variant),
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: `dist-${variant}`,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/index.html'),
        options: resolve(__dirname, 'src/options/index.html'),
      },
    },
  },
});
