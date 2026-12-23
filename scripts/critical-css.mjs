// Post-build (runs after `astro build`, see package.json):
// 1. Bundle each page's ~27 stylesheets into one file (one download, one re-layout instead of 27).
// 2. Put the CSS the page actually uses straight into its <head>, and load the bundle without blocking the first paint.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Beasties from 'beasties';

const dist = path.resolve(import.meta.dirname, '../dist');
const beasties = new Beasties({
	path: dist,
	publicPath: '/',
	preload: 'media', // the bundle loads as media="print" and switches to "all" once loaded
	noscriptFallback: true,
	inlineFonts: true, // keep the @font-face rules in the inlined CSS, so text shows in Raleway/Open Sans from the first paint
	preloadFonts: false, // ponytail: fonts use font-display:swap; preloading every weight just competes with the LCP image
	pruneSource: false, // ponytail: true drops some rules from the bundle without inlining them (lost the open-menu rule), so keep the full sheet
	reduceInlineStyles: false,
	mergeStylesheets: true,
	compress: false, // ponytail: its minifier drops the ';' between CSS variables (--a:1px--b:2px), which breaks Elementor spacing
	// state classes the menu script adds; inline them so the menu works even before the full stylesheet arrives
	allowRules: [/offcanvas-elements\.active/, /elementskit-dropdown-open/, /ekit-dropdown-open-onclick/],
	logLevel: 'warn',
});

const linkRe = /<link rel="stylesheet"[^>]*href="(\/[^"?]+\.css)[^"]*"[^>]*>\n?/g;
// url(...) in a stylesheet is relative to that file; make it absolute so the bundle can live anywhere
const absUrls = (css, file) => css.replace(/url\(\s*(['"]?)(?!data:|https?:|\/|#)([^'")]+)\1\s*\)/g, (m, q, u) => `url(${q}${path.posix.join(path.posix.dirname(file), u)}${q})`);

const pages = fs.readdirSync(dist, { recursive: true }).filter((f) => /(^|[\\/])(index|404)\.html$/.test(f));
const bundles = new Set();
for (const f of pages) {
	const file = path.join(dist, f);
	let html = fs.readFileSync(file, 'utf8');
	const head = html.slice(0, html.indexOf('</head>'));
	const hrefs = [...head.matchAll(linkRe)].map((m) => m[1]);
	if (hrefs.length > 1) {
		const css = hrefs.map((h) => `/* ${h} */\n` + absUrls(fs.readFileSync(path.join(dist, h), 'utf8'), h)).join('\n');
		const name = `/assets/site-${crypto.createHash('md5').update(css).digest('hex').slice(0, 8)}.css`;
		if (!bundles.has(name)) { fs.mkdirSync(path.join(dist, 'assets'), { recursive: true }); fs.writeFileSync(path.join(dist, name), css); bundles.add(name); }
		let first = true;
		html = head.replace(linkRe, () => (first ? ((first = false), `<link rel="stylesheet" href="${name}">\n`) : '')) + html.slice(head.length);
	}
	html = await beasties.process(html);
	// What's left in the bundle only matches things JS adds later (open menu, dialogs...), so fetch it after the page
	// has loaded instead of alongside the banner photo. The <noscript> copy Beasties adds stays as the no-JS fallback.
	html = html.replace(/<link rel="stylesheet" href="(\/assets\/site-[^"]+\.css)" media="print" onload="this\.media='all'">/,
		(m, href) => `<script>addEventListener('load',function(){var l=document.createElement('link');l.rel='stylesheet';l.href='${href}';document.head.appendChild(l)})</script>`);
	fs.writeFileSync(file, html);
}
console.log(`critical CSS inlined on ${pages.length} pages, ${bundles.size} stylesheet bundles`);
