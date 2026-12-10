import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Pre-bundle the lazily imported AI SDK with the rest of Firebase; found late,
  // it gets its own copy of firebase/app and fails with "Service AI is not available".
  optimizeDeps: { include: ['firebase/ai'] },
  plugins: [react(), tailwindcss()],
  build: {
    // Firestore's realtime SDK is a separately lazy-loaded vendor chunk.
    // Its minified size is about 588 KB; keep a little headroom without
    // hiding growth in the app's own chunks.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // The database SDK is only needed by the signed-in screens. Without an
        // explicit split, Rollup hoists it into the main chunk and the public
        // landing page pays for it.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) {
            return 'firebase-firestore'
          }
          if (id.includes('@firebase/auth') || id.includes('firebase/auth')) {
            return 'firebase-auth'
          }
          if (id.includes('@firebase/app') || id.includes('firebase/app')) {
            return 'firebase-app'
          }
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')
            || id.includes('node_modules/scheduler')) {
            return 'react'
          }
          if (id.includes('node_modules/react-router') || id.includes('node_modules/@remix-run')) {
            return 'router'
          }
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
})
