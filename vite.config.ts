import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// base './' để bản build chạy được ở GitHub Pages (đường dẫn /Project-graph-input/)
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
