// Cloudflare Pages Function for /api/stats (only if deployed as a Pages project; the Worker uses worker/index.js).
import { handleStats } from '../../api/_cf.js';

export const onRequest = ({ request, env }) => handleStats(request, env);
