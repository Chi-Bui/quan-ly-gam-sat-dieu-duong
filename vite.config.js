import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Khi phát triển: chạy `npm run dev:api` (wrangler dev, cổng 8787) cho backend
// và `npm run dev` (Vite, cổng 5173) cho giao diện. Vite chuyển tiếp /api sang
// Worker nên trình duyệt vẫn thấy một origin duy nhất, y như lúc chạy thật.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          data: ['@tanstack/react-query'],
        },
      },
    },
  },
})
