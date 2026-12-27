import { defineConfig } from 'vite';
import { pageNotes } from './pageNotes.ts';

export default defineConfig({
  plugins: [pageNotes()],
  server: {
    port: 5173,
    strictPort: true,
    // The page talks to the game server on its own address, so no cross-site setup is needed.
    proxy: { '/ws': { target: 'ws://127.0.0.1:8787', ws: true } },
  },
  build: { target: 'es2022' },
});
