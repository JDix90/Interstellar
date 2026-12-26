import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION, generateGalaxy } from '@galaxy/shared';
import { loadPage } from '../src/page.ts';
import { startServer, type RunningServer } from '../src/server.ts';
import { MemoryStore } from '../src/store.ts';
import { World } from '../src/world.ts';

const script = `console.log('${'galaxy '.repeat(400)}');`;
let folder: string;
let server: RunningServer;
let base: string;

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'atlas-page-'));
  const dist = join(folder, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Atlas</title>');
  writeFileSync(join(dist, 'assets', 'index-abc.js'), script);
  writeFileSync(join(dist, 'galaxy.json'), '{"old":true}');
  writeFileSync(join(folder, 'galaxy.json'), '{"played":true}');
  writeFileSync(join(folder, 'secret.db'), 'secret');
  const world = new World(generateGalaxy(7, 200), new MemoryStore());
  server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], page: loadPage(dist, join(folder, 'galaxy.json')) });
  base = `http://127.0.0.1:${server.port}`;
});

afterAll(async () => {
  await server.close();
  rmSync(folder, { recursive: true });
});

/** Asks for a path exactly as written, which fetch() would tidy up first. */
const raw = (path: string) =>
  new Promise<{ status: number; body: string }>((resolve, reject) => {
    const asked = request({ host: '127.0.0.1', port: server.port, path }, (response) => {
      let body = '';
      response.on('data', (chunk) => (body += chunk));
      response.on('end', () => resolve({ status: response.statusCode!, body }));
    });
    asked.on('error', reject);
    asked.end();
  });

describe('the page', () => {
  it('is delivered at the server\'s own address, and checked for changes each time', async () => {
    const response = await fetch(`${base}/?profile=two`);
    expect(await response.text()).toContain('<title>Atlas</title>');
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-cache');
    const again = await fetch(base, { headers: { 'if-none-match': response.headers.get('etag')! } });
    expect(again.status).toBe(304);
  });

  it('sends its scripts compressed, to be kept', async () => {
    for (const encoding of ['br', 'gzip', 'identity']) {
      const response = await fetch(`${base}/assets/index-abc.js`, { headers: { 'accept-encoding': encoding } });
      expect(response.headers.get('content-encoding')).toBe(encoding === 'identity' ? null : encoding);
      if (encoding !== 'identity') expect(Number(response.headers.get('content-length'))).toBeLessThan(script.length / 4);
      expect(await response.text()).toBe(script);
      expect(response.headers.get('cache-control')).toContain('immutable');
    }
  });

  it('comes with the map the server plays on', async () => {
    expect(await (await fetch(`${base}/galaxy.json`)).json()).toEqual({ played: true });
  });

  it('is all that can be reached', async () => {
    for (const path of ['/nothing', '/../secret.db', '/assets/../../secret.db', '/%2e%2e/secret.db', '/..%2fsecret.db', '//secret.db', '/assets']) {
      const { status, body } = await raw(path);
      expect(status).toBe(404);
      expect(body).not.toContain('secret');
    }
    expect((await fetch(base, { method: 'POST', body: 'x' })).status).toBe(405);
    expect(await (await fetch(`${base}/health`)).text()).toBe('ok\n');
    expect(await (await fetch(base, { method: 'HEAD' })).text()).toBe('');
  });

  it('plays the game from the same address', async () => {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: { origin: base } } as never);
    const first = new Promise<{ type: string }>((resolve, reject) => {
      socket.addEventListener('message', (event) => resolve(JSON.parse(String(event.data))));
      socket.addEventListener('error', () => reject(new Error('refused')));
    });
    socket.addEventListener('open', () => socket.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION })));
    expect((await first).type).toBe('welcome');
    socket.close();
  });

  it('says what to do if it has not been built', () => {
    expect(() => loadPage(join(folder, 'nowhere'), '')).toThrow('npm run build');
  });
});
