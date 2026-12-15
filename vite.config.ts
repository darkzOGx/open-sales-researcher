import { defineConfig } from 'vite'
export default defineConfig(({ mode }) => ({
  root: 'web',
  base: mode === 'demo' ? '/open-sales-researcher/' : '/',
  build: { outDir: mode === 'demo' ? '../dist/demo' : '../dist/web', emptyOutDir: true },
  server: {
    host: '127.0.0.1',
    hmr: false,
    fs: {
      strict: true,
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem,sqlite,sqlite-wal,sqlite-shm}',
        '**/.git/**',
        '**/.osr/**',
        '**/output/**',
      ],
    },
  },
}))
