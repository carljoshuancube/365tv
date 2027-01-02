// /api/* -> the same proxy that Vercel uses (api/proxy.js), with Cloudflare's visitor details under the names it expects
import handler from '../../api/proxy.js';
export const onRequest = ({ request, params }) => {
  const u = new URL(request.url); u.searchParams.set('path', [].concat(params.path || []).join('/'));
  const h = new Headers(request.headers), cf = request.cf || {};
  h.delete('x-forwarded-for'); h.set('x-real-ip', request.headers.get('cf-connecting-ip') || '');
  h.delete('x-vercel-ip-city'); h.delete('x-vercel-ip-country');
  if (cf.city) h.set('x-vercel-ip-city', encodeURIComponent(cf.city));
  if (cf.country) h.set('x-vercel-ip-country', cf.country);
  return handler(new Request(u, { method: request.method, headers: h, body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body }));
};
