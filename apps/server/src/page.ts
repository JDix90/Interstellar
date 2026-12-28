import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
/** Kinds of file that get smaller when compressed. */
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);

interface PageFile {
  type: string;
  etag: string;
  /** Whether a file of this name never changes, because its name is made from what is in it. */
  forever: boolean;
  plain: Buffer;
  br?: Buffer;
  gzip?: Buffer;
}

/** The built page, by the path each file is asked for at. */
export type Page = Map<string, PageFile>;

function pageFile(path: string, plain: Buffer): PageFile {
  const extension = extname(path).toLowerCase();
  return {
    type: TYPES[extension] ?? 'application/octet-stream',
    etag: `"${createHash('sha256').update(plain).digest('base64url').slice(0, 22)}"`,
    forever: path.startsWith('/assets/'),
    plain,
    ...(COMPRESSIBLE.has(extension) && {
      br: brotliCompressSync(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: plain.length } }),
      gzip: gzipSync(plain, { level: 9 }),
    }),
  };
}

/**
 * Reads the built page into memory. Only what is found here can ever be asked
 * for, so no request can reach any other file. The map is the one the server
 * plays on, whatever the page was built with.
 */
export function loadPage(folder: string, galaxy: string): Page {
  if (!existsSync(join(folder, 'index.html'))) throw new Error(`There is no built page in ${folder}. Run "npm run build" first.`);
  const page: Page = new Map();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const path = `/${relative(folder, file).split(sep).join('/')}`;
    page.set(path, pageFile(path, path === '/galaxy.json' ? Buffer.from(galaxy) : readFileSync(file)));
  }
  page.set('/', page.get('/index.html')!);
  const admin = page.get('/admin.html');
  if (admin) page.set('/admin', admin);
  return page;
}

/** Where a page asks for the map it is to be played on. */
export const MAP_PATH = '/map';

/** The map by itself, for pages that are not served from here. */
export const mapPage = (galaxy: string): Page => new Map([[MAP_PATH, pageFile('/galaxy.json', Buffer.from(galaxy))]]);

/** Answers a request for part of the page. */
export function servePage(page: Page, request: IncomingMessage, response: ServerResponse): void {
  const plainly = (status: number, text: string, headers = {}) => {
    response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...headers });
    response.end(request.method === 'HEAD' ? undefined : text);
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') return plainly(405, 'Only GET is answered here.\n', { allow: 'GET, HEAD' });
  const file = page.get((request.url ?? '/').split(/[?#]/)[0]!);
  if (!file) return plainly(404, 'There is nothing here.\n');

  const headers: Record<string, string | number> = {
    'content-type': file.type,
    etag: file.etag,
    // The page itself is checked each time, so a new version is seen at once.
    'cache-control': file.forever ? 'public, max-age=31536000, immutable' : 'no-cache',
    vary: 'accept-encoding',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    // No other site may show the game inside a page of its own.
    'content-security-policy': "frame-ancestors 'none'",
  };
  if (request.headers['if-none-match']?.includes(file.etag)) {
    response.writeHead(304, headers);
    response.end();
    return;
  }
  const accepted = String(request.headers['accept-encoding'] ?? '');
  const encoding = file.br && /\bbr\b/.test(accepted) ? 'br' : file.gzip && /\bgzip\b/.test(accepted) ? 'gzip' : null;
  const body = encoding ? file[encoding]! : file.plain;
  if (encoding) headers['content-encoding'] = encoding;
  headers['content-length'] = body.length;
  response.writeHead(200, headers);
  response.end(request.method === 'HEAD' ? undefined : body);
}
