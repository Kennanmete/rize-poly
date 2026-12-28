import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    // Geliştirirken oda bağlantısı 'npm run sunucu' ile açılan sunucuya gider
    proxy: { '/ws': { target: 'ws://localhost:5299', ws: true } },
  },
});
