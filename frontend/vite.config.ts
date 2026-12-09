import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const sharedProxy = {
  '/api': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    secure: false,
  },
  '/uploads': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    secure: false,
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: sharedProxy,
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: sharedProxy,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          barcode: ['jsbarcode', '@zxing/browser', '@zxing/library'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
