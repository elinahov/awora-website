// Cloudflare Pages Function for /api/gift (only if deployed as a Pages project; the Worker uses worker/index.js).
import { handleGift } from '../../api/_cf.js';

export const onRequest = ({ request, env }) => handleGift(request, env);
