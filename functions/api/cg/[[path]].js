// Cloudflare Pages Function: a small, cached proxy to the CoinGecko API, served at /api/cg/<path>.
// - The API key (if any) lives here as a Pages secret, never in the app bundle.
// - Every visitor shares one cached copy for a few minutes, so the app stays well under rate limits.
// - Only the read-only endpoints the app uses are allowed through.
//
// Pages secrets (optional; without a key it uses CoinGecko's public API):
//   COINGECKO_API_KEY   your CoinGecko key
//   COINGECKO_PLAN      "pro" for a paid plan (Analyst, Lite…), anything else for a Demo key

const ALLOWED = [
  /^search$/,
  /^simple\/price$/,
  /^coins\/markets$/,
  /^coins\/[a-z0-9-]+\/market_chart$/,
  /^coins\/[a-z0-9-]+\/market_chart\/range$/,
];

const TTL_SECONDS = 300;

export async function onRequestGet({ request, params, env, waitUntil }) {
  const path = Array.isArray(params.path) ? params.path.join('/') : String(params.path ?? '');
  if (!ALLOWED.some((re) => re.test(path))) return json({ error: 'not allowed' }, 404);

  const cache = caches.default;
  const cacheKey = new Request(new URL(request.url).toString(), { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const pro = env.COINGECKO_PLAN === 'pro';
  const base = pro ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
  const headers = { accept: 'application/json', 'user-agent': 'CalledIt/1.0 (+https://calledit-longtail.pages.dev)' };
  if (env.COINGECKO_API_KEY) headers[pro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = env.COINGECKO_API_KEY;

  const upstream = await fetch(`${base}/${path}${new URL(request.url).search}`, { headers });
  const body = await upstream.text();
  const res = new Response(body, {
    status: upstream.status,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
      'cache-control': upstream.ok ? `public, max-age=${TTL_SECONDS}` : 'no-store',
    },
  });
  if (upstream.ok) waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}

export function onRequestOptions() {
  return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET' } });
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
}
