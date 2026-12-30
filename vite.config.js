import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  server: {
    // Geliştirirken oda bağlantısı 'npm run sunucu' ile açılan sunucuya gider
    proxy: { '/ws': { target: 'ws://localhost:5299', ws: true } },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        teaser: resolve(__dirname, 'teaser.html'),
      },
    },
  },
});
