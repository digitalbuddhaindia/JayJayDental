// Run after a build: node scripts/seo-check.mjs — fails if a page loses its SEO basics or a link/image is broken.
import fs from 'node:fs';
import path from 'node:path';
const dist = path.resolve(import.meta.dirname, '../dist');
const site = 'https://jayjaysdental.com';
const has = (u) => { const p = path.join(dist, decodeURI(u.split(/[?#]/)[0])); return fs.existsSync(u.split(/[?#]/)[0].endsWith('/') ? path.join(p, 'index.html') : p); };
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;|&#38;/g, '&').replace(/&#39;/g, "'").trim();
const errors = [], seen = new Map();
const sitemap = [...fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
for (const loc of sitemap) {
	const page = loc.slice(site.length), err = (m) => errors.push(`${page}: ${m}`);
	const full = fs.readFileSync(path.join(dist, page, 'index.html'), 'utf8');
	const html = full.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
	const head = html.slice(0, html.indexOf('</head>'));
	const meta = (k) => text(head.match(new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)"`))?.[1] ?? '');
	const title = text(head.match(/<title>(.*?)<\/title>/)?.[1] ?? ''), desc = meta('description');
	const h1 = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]));
	if (!title || title.length > 60) err(`title length ${title.length}`);
	if (desc.length < 110 || desc.length > 160) err(`description length ${desc.length}`);
	for (const v of [title, desc]) { if (seen.has(v)) err(`same text as ${seen.get(v)}: ${v}`); seen.set(v, page); }
	if (h1.length !== 1) err(`${h1.length} main headings`);
	if (!head.includes(`<link rel="canonical" href="${loc}"`)) err('canonical');
	if (!has(meta('og:image').slice(site.length))) err('share image missing');
	const ld = JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
	if (!ld['@graph'].some((n) => n['@type'] === 'Dentist' && n.openingHoursSpecification)) err('business details');
	for (const [img] of html.matchAll(/<img[^>]*>/g)) if (!/ alt="[^"]+"/.test(img)) err(`no alt: ${img.slice(0, 120)}`);
	for (const [, u] of html.matchAll(/<(?:a|img|source)\b[^>]*? (?:href|src)="([^"]*)"/g)) if (!u || (/^\/(?!\/)/.test(u) && !has(u))) err(`broken link "${u}"`);
	console.log(`${page.padEnd(32)} ${title.length}/${desc.length}  ${title}  [H1: ${h1.join(' | ')}]`);
}
if (sitemap.length < 13) errors.push(`sitemap has only ${sitemap.length} pages`);
console.log(errors.length ? '\nPROBLEMS\n' + errors.join('\n') : `\nOK: ${sitemap.length} pages`);
process.exitCode = errors.length ? 1 : 0;
