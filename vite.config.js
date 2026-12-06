import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: '/',
  server: {
    watch: {
      ignored: [
        path.resolve(__dirname, 'recomendacoes.json'),
        path.resolve(__dirname, 'referencia'),
      ],
    },
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
  },
});
