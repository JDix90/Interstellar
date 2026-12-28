import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { pageNotes } from './pageNotes.ts';

export default defineConfig({
  plugins: [pageNotes()],
  server: {
    port: 5173,
    strictPort: true,
    // Lets a page share memory with the worker that watches over it (src/trail.ts).
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
    // The page talks to the game server on its own address, so no cross-site setup is needed.
    proxy: { '/map': 'http://127.0.0.1:8787', '/admin/': 'http://127.0.0.1:8787', '/ws': { target: 'ws://127.0.0.1:8787', ws: true } },
  },
  // The admin's dashboard is a page of its own, so that players never load it.
  build: { target: 'es2022', rollupOptions: { input: { index: fileURLToPath(new URL('index.html', import.meta.url)), admin: fileURLToPath(new URL('admin.html', import.meta.url)) } } },
});
