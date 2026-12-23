import { cleanName, decode } from '../shared/codec.js';

/**
 * Serves /c?d=... on Vercel. Chat apps do not run JavaScript, so the preview text has to be in the
 * HTML. This returns the normal page with personal Open Graph tags. The game itself never needs
 * it: if anything here fails, the visitor is redirected to the static page with the same link.
 */
const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function personalise(html, token) {
  const fields = decode(token);
  if (!fields) return html;
  const [rawName, weight, rawBar] = fields;
  if (!Number.isInteger(weight) || weight < 0 || weight > 600) return html;
  const name = cleanName(rawName) || 'A friend';
  const bar = typeof rawBar === 'string' ? rawBar.slice(0, 30) : 'the bar';
  const title = escape(
    weight > 0 ? `${name} lifted ${weight}kg at ${bar}. Your turn.` : `${name} went to the ER at ${bar}. Can you do better?`,
  );
  const swap = (page, tag) =>
    page.replace(new RegExp(`(<meta (?:property|name)="${tag}" content=")[^"]*`), (_, start) => start + title);
  return ['og:title', 'twitter:title'].reduce(swap, html).replace(/<title>[^<]*/, () => `<title>${title}`);
}

export async function GET(request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('d') ?? '';
  try {
    const page = await fetch(new URL('/index.html', url.origin), { redirect: 'manual' });
    if (!page.ok) throw new Error(`index.html returned ${page.status}`);
    return new Response(personalise(await page.text(), token), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, s-maxage=3600' },
    });
  } catch {
    return Response.redirect(new URL(`/?d=${encodeURIComponent(token)}`, url.origin), 302);
  }
}
