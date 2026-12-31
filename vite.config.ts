import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// base './' để bản build chạy được ở GitHub Pages (đường dẫn /Project-graph-input/)
export default defineConfig({
  base: './',
  plugins: [react()],
  // npm run dev:server chạy backend ở cổng 8787; Vite chuyển các lệnh gọi /api sang đó.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts', 'src/algorithms/**/*.ts', 'src/player/**/*.ts', 'src/viz/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      reporter: ['text-summary', 'text', 'html'],
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 85 },
    },
  },
})
