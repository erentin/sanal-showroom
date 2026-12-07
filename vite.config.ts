import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' : uygulama alt dizinde de (ör. GitHub Pages) çalışsın diye göreli yollar kullanılır.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
});
