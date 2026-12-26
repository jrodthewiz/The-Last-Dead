import { ROOM_PATH, d1Rooms, roomRequest } from '../coop/rooms.js';

// Standalone edge host for The Last Dead · Blackwater.
//
// Static release files are served by Workers Static Assets, and the Worker runs
// first (`assets.run_worker_first` in wrangler.jsonc) so it can redirect retired
// hostnames before anything else. It also serves the co-op radio API through the
// canonical protocol in coop/rooms.js so the browser client and the hosted
// backend cannot drift apart.
//
// D1 is required: Workers isolates do not share memory, and the room directory
// must survive across requests, so the same `coop_rooms` schema used by the
// Sites deployment is bound as `DB`.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/^\/legacy(?:\.html)?\/?$/.test(url.pathname)) {
      return Response.redirect('https://thelastdead.jrod.download/', 308);
    }

    // Canonical hostname is thelastdead.jrod.download. lastdead was detached
    // 2026-11-27 (NXDOMAIN like blackwater); this 308 remains as defense-in-depth
    // by a jrod-hub route if its DNS is ever restored.
    if (url.hostname === 'blackwater.jrod.download' || url.hostname === 'lastdead.jrod.download') {
      const target = `https://thelastdead.jrod.download${url.pathname}${url.search}`;
      return new Response(null, {
        status: 308,
        headers: { Location: target, 'Cache-Control': 'no-store' },
      });
    }

    if (url.pathname === ROOM_PATH || url.pathname.startsWith(`${ROOM_PATH}/`)) {
      if (!env.DB) {
        return Response.json(
          { error: 'The expedition radio is temporarily unavailable.' },
          { status: 503, headers: { 'cache-control': 'no-store' } },
        );
      }
      return roomRequest(request, d1Rooms(env.DB));
    }

    // /healthz gives the deploy check a cheap Worker-side probe without
    // touching the game bundle or the room directory.
    if (url.pathname === '/healthz') {
      return Response.json(
        { ok: true, service: 'the-last-dead', transport: 'https', version: 1 },
        { headers: { 'cache-control': 'no-store' } },
      );
    }

    const asset = await env.ASSETS.fetch(request);
    // Only the versioned phone payloads are immutable. Keep the manifest,
    // HTML and all unversioned gameplay code revalidating on every visit.
    if (asset.status === 200 && /^\/assets\/touch\/[\w-]+\.[a-f0-9]{16}\.(?:webp|bin)$/.test(url.pathname)) {
      const cached = new Response(asset.body, asset);
      cached.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return cached;
    }
    return asset;
  },
};
