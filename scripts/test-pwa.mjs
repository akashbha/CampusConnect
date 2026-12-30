import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve('dist');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const listeners = new Map();
const stores = new Map();
const origin = 'https://campus.example';
let online = true;
let skipped = false;
let claimed = false;
const keyOf = (request) => typeof request === 'string' ? new URL(request, origin).href : request.url;
const caches = {
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async addAll(urls) {
        for (const url of urls) {
          assert.ok(fs.existsSync(path.join(root, decodeURIComponent(url))), `Missing precache asset ${url}`);
          store.set(keyOf(url), new Response(`cached:${url}`));
        }
      },
      async match(request) { return store.get(keyOf(request))?.clone(); },
    };
  },
  async keys() { return [...stores.keys()]; },
  async delete(name) { return stores.delete(name); },
};
const self = {
  location: { origin },
  addEventListener(type, listener) { listeners.set(type, listener); },
  skipWaiting() { skipped = true; },
  clients: { async claim() { claimed = true; } },
};
async function fetch(request) {
  if (!online) throw new Error('offline');
  return new Response(`network:${keyOf(request)}`);
}
vm.runInNewContext(worker, { self, caches, URL, Response, Set, fetch });
async function lifecycle(type, data) {
  let promise;
  listeners.get(type)({ data, waitUntil(value) { promise = value; } });
  await promise;
}
async function request(url, mode = 'cors', method = 'GET') {
  let response;
  listeners.get('fetch')({ request: { url: new URL(url, origin).href, mode, method }, respondWith(value) { response = value; } });
  return response ? await response : undefined;
}
await lifecycle('install');
assert.equal(skipped, false, 'updates must wait for user approval');
await lifecycle('activate');
assert.equal(claimed, true);
assert.equal(await (await request('/offline.html')).text(), 'cached:/offline.html');
assert.equal(await request('/api/auth/me'), undefined, 'API responses must never enter the cache');
assert.equal(await request('/socket.io/?transport=polling'), undefined);
assert.equal(await request('/api/messages', 'cors', 'POST'), undefined);
assert.equal(await request('https://other.example/file'), undefined);
online = false;
assert.equal(await (await request('/student/dashboard', 'navigate')).text(), 'cached:/offline.html');
await lifecycle('message', { type: 'ACTIVATE_UPDATE' });
assert.equal(skipped, true);
console.log('PWA checks passed: precache, offline navigation, private requests and update activation.');
