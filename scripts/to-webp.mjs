// One-off: convert every PNG/JPEG the pages use into a WebP next to it, then point the pages at the WebP.
// Originals stay in place (og:image and schema logo still use them). Safe to re-run.
// Usage: node scripts/to-webp.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const pub = path.join(root, 'public');
const files = [
	...fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.astro')).map((f) => path.join(root, 'src', f)),
	...fs.readdirSync(path.join(pub, 'wp-content/uploads/elementor/css')).filter((f) => f.endsWith('.css')).map((f) => path.join(pub, 'wp-content/uploads/elementor/css', f)),
];
// Same-site references only; absolute https://jayjaysdental.com/... ones (og:image, schema) are left alone.
const ref = /(?<![\w.])\/wp-content\/uploads\/[^"' ,)]+?\.(?:png|jpe?g)(?=["' ,)])/gi;

const urls = new Set(files.flatMap((f) => fs.readFileSync(f, 'utf8').match(ref) || []));
const done = new Map();
let before = 0, after = 0;
for (const u of urls) {
	const src = path.join(pub, decodeURI(u));
	if (!fs.existsSync(src)) { console.log('missing', u); continue; }
	const outUrl = u.replace(/\.(png|jpe?g)$/i, '.webp');
	const out = path.join(pub, decodeURI(outUrl));
	if (!fs.existsSync(out)) await sharp(src).webp({ quality: 78, alphaQuality: 90, effort: 6 }).toFile(out);
	const a = fs.statSync(src).size, b = fs.statSync(out).size;
	if (b >= a) { fs.unlinkSync(out); continue; } // ponytail: keep the original when WebP isn't smaller
	before += a; after += b; done.set(u, outUrl);
}
for (const f of files) {
	const t = fs.readFileSync(f, 'utf8');
	const n = t.replace(ref, (m) => done.get(m) || m);
	if (n !== t) fs.writeFileSync(f, n);
}
console.log(`${done.size} images → WebP: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
