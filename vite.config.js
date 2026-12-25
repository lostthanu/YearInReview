import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use repository subpath for GitHub Pages (https://lostthanu.github.io/YearInReview/)
// Override with VITE_BASE=/ if deploying to a custom domain or root.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/YearInReview/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
