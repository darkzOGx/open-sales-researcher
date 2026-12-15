import { defineConfig } from 'vite'
export default defineConfig({
  root: 'web',
  build: { outDir: '../dist/web', emptyOutDir: true },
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
})
