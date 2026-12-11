import { gzipSync } from 'node:zlib';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '../dist');
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
const entry = html.match(/<script[^>]+type="module"[^>]+src="([^"]+\.js)"/i)?.[1];
const preloads = [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/gi)].map((match) => match[1]);
if (!entry) throw new Error('No initial module entry found in dist/index.html');
const files = [...new Set([entry, ...preloads])];
const bytes = files.reduce((total, file) => {
  const pathname = new URL(file, 'https://stockverse.invalid').pathname;
  const assetsIndex = pathname.lastIndexOf('/assets/');
  const assetPath = assetsIndex >= 0 ? pathname.slice(assetsIndex + 1) : pathname.replace(/^\//, '');
  return total + gzipSync(readFileSync(resolve(dist, assetPath))).byteLength;
}, 0);
const kb = (bytes / 1024).toFixed(2);
console.log(`Initial JS gzip: ${kb} KB (limit: 400 KB; lazy scene and three excluded)`);
if (bytes >= 400 * 1024) throw new Error(`Initial JavaScript gzip budget exceeded: ${kb} KB`);
