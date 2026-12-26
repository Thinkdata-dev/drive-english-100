import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/drive-english-100/',
  plugins: [react()],
  server: {
    port: 5178,
    host: true,
  },
});
