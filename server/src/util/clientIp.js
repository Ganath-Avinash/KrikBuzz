import net from 'node:net';

// The caller's real address. Render sits behind Cloudflare, so Express's `req.ip` (one proxy hop) is
// a Cloudflare edge address that changes between requests, which silently defeated every per-IP limit.
// Cloudflare overwrites CF-Connecting-IP on every request it forwards, so it is trustworthy there;
// anywhere else (local, tests) the header is absent and we fall back to req.ip.
export function clientIp(req) {
  const cf = req.headers['cf-connecting-ip'];
  return typeof cf === 'string' && net.isIP(cf.trim()) ? cf.trim() : req.ip;
}
