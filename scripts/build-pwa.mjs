import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('dist');
function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(file) : [file];
  });
}
const files = listFiles(root)
  .filter((file) => !['sw.js', 'server.cjs', 'server.cjs.map'].includes(path.basename(file)))
  .sort();
const hash = createHash('sha256');
for (const file of files) {
  hash.update(path.relative(root, file));
  hash.update(fs.readFileSync(file));
}
const template = fs.readFileSync('src/pwa/worker-template.js', 'utf8');
hash.update(template);
const urls = files.map((file) => '/' + path.relative(root, file).split(path.sep).join('/'));
const worker = template
  .replace('__BUILD_ID__', JSON.stringify(hash.digest('hex').slice(0, 16)))
  .replace('__PRECACHE_URLS__', JSON.stringify(urls));
fs.writeFileSync(path.join(root, 'sw.js'), worker);
