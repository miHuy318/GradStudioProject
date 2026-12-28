import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The client calls relative paths (/api/...). Both the development server and
// `vite preview` forward them to the mock (or, in PA#4, the Express server).
const proxy = {
  '/api': { target: 'http://localhost:3001', changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
