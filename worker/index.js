// Cloudflare Worker entry (wrangler.jsonc). Static files in dist/ are served by the assets
// binding before this runs; only / and /api/* reach the Worker (assets.run_worker_first).
import { handleGift, handleOrder, handleStats } from '../api/_cf.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    // The bare domain always opens the Armenian site (the default); English is one click away.
    if (pathname === '/') return Response.redirect(new URL('/hy', request.url), 302);
    if (pathname === '/api/order') return handleOrder(request, env);
    if (pathname === '/api/gift') return handleGift(request, env);
    if (pathname === '/api/stats') return handleStats(request, env);
    if (pathname.startsWith('/api/')) return Response.json({ error: 'Not found' }, { status: 404 });
    return env.ASSETS.fetch(request);
  }
};
