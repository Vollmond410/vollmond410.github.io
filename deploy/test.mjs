import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { Script } from 'node:vm';
import worker from '../dist/_worker.js';

const origin = 'https://vollmond410.pages.dev';
const app = '/assets/app.js';
const music = '/assets/audio/music/HTA_ExMachina.ogg';
const env = { ASSETS: {
  async fetch(request) {
    const url = new URL(request.url);
    assert.equal(url.origin, origin);
    assert.match(url.pathname, /^\/payload\/[a-f0-9]{64}\.bin$/);
    assert.equal(request.headers.has('Range'), false);
    return new Response(await readFile('dist' + url.pathname));
  }
} };
const get = (path, headers = {}) => worker.fetch(new Request(origin + path, { headers }), env);
const embedded = dest => ({ 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Dest': dest, Referer: origin + '/' });

test('Главная страница и скрипт с того же сайта', async () => {
  const page = await get('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('Content-Type'), /^text\/html/);
  assert.match(await page.text(), /<title[^>]*>[^<]*Vollmond/i);
  const js = await get(app + '?v=13', embedded('script'));
  assert.equal(js.status, 200);
  assert.match(js.headers.get('Content-Type'), /javascript/);
  const code = await js.text();
  assert.match(code, /document\.querySelector/);
  new Script(code);
});

test('Прямые ссылки, сторонние страницы и служебные файлы закрыты', async () => {
  const [packet] = await readdir('dist/payload');
  for (const path of [app, music, '/assets/data/deck.js', '/assets/data/pda/00.js']) {
    assert.equal((await get(path)).status, 404, path);
    assert.equal((await get(path, { ...embedded('document'), 'Sec-Fetch-Mode': 'navigate' })).status, 404);
  }
  for (const path of ['/_worker.js', '/_routes.json', '/.git/config', '/local/settings.json',
                      '/deploy/test.mjs', '/missing.js', '/payload/' + packet]) {
    assert.equal((await get(path, embedded('script'))).status, 404, path);
  }
  assert.equal((await get(app, { ...embedded('script'), 'Sec-Fetch-Site': 'cross-site' })).status, 404);
  assert.equal((await get(music, { ...embedded('audio'), Referer: origin + '.invalid/' })).status, 404);
});

test('Перемотка OGG возвращает именно запрошенные байты', async () => {
  const original = await readFile(music.slice(1));
  const range = Range => get(music, { ...embedded('audio'), Range });
  const part = await range('bytes=77-125');
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('Content-Range'), 'bytes 77-125/' + original.length);
  assert.equal(part.headers.get('Content-Length'), '49');
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), original.subarray(77, 126));
  assert.equal((await range('bytes=' + original.length + '-')).status, 416);
});
