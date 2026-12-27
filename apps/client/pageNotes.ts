import type { Plugin } from 'vite';

/** How long a page in sight may go without a word before it counts as frozen. */
const SILENT_MS = 7000;
const MOST_NOTES = 25;

/** Keeps what pages say of themselves (src/watch.ts), and gives it out at /__page for `npm run checkup`. Only while playing on one's own computer. */
export function pageNotes(): Plugin {
  const notes: string[] = [];
  const pages = new Map<string, { at: number; text: string; here: boolean }>();
  const clock = (at: number) => new Date(at).toTimeString().slice(0, 8);
  return {
    name: 'page-notes',
    apply: 'serve',
    configureServer(server) {
      server.ws.on('page', ({ page, kind, text }: { page: string; kind: 'beat' | 'note' | 'gone'; text: string }) => {
        const at = Date.now();
        const before = pages.get(page);
        if (before?.here && at - before.at > SILENT_MS) notes.push(`${clock(at)} ${page}: is back after ${((at - before.at) / 1000).toFixed(0)} s of silence`);
        pages.set(page, { at, text: kind === 'note' ? (before?.text ?? '') : text, here: kind !== 'gone' });
        if (kind === 'note') notes.push(`${clock(at)} ${page}: ${text}`);
        notes.splice(0, notes.length - MOST_NOTES);
      });
      server.middlewares.use('/__page', (req, res) => {
        if (req.method === 'POST') {
          // From the worker that watches over a page (src/trail.ts).
          let text = '';
          req.on('data', (part: Buffer) => (text = (text + part.toString()).slice(0, 4000)));
          req.on('end', () => {
            notes.push(`${clock(Date.now())} ${text}`);
            console.log(`\nThe page ${text}\n`);
            res.end();
          });
          return;
        }
        const now = Date.now();
        const last = [...pages].slice(-4).map(([page, { at, text, here }]) => {
          const ago = ((now - at) / 1000).toFixed(0);
          return `${page}: ${here && now - at > SILENT_MS ? `FROZEN or its computer slept, silent for ${ago} s; before that` : `last word ${ago} s ago`}: ${text}`;
        });
        res.end([...notes, ...last].join('\n'));
      });
    },
  };
}
