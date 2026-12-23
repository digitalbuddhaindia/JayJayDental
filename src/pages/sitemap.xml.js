// Lists every page folder automatically; a new src/pages/<name>/index.astro shows up here on the next build.
const pages = Object.keys(import.meta.glob('./**/index.astro')).map((f) => f.replace(/^\./, '').replace(/index\.astro$/, '')).sort();
export const GET = () => new Response(
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>https://jayjaysdental.com${p}</loc></url>`).join('\n')}\n</urlset>\n`,
	{ headers: { 'Content-Type': 'application/xml' } },
);
