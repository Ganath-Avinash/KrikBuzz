import { verifyToken } from './jwt.js';
import { HttpError, wrap } from '../util/errors.js';

// Loads the user from the DB on every request so a changed role takes effect immediately
// and a deleted user cannot keep using an old token. The role is never trusted from the token.
export function authMiddleware({ pool, config }) {
  const loadUser = async (token) => {
    let payload;
    try { payload = verifyToken(token, config.jwtSecret); } catch { return null; }
    const { rows } = await pool.query('SELECT id,email,name,role FROM users WHERE id=$1', [payload.sub]);
    return rows[0] || null;
  };

  const optionalAuth = wrap(async (req, _res, next) => {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) req.user = await loadUser(h.slice(7));
    next();
  });

  const requireAuth = wrap(async (req, _res, next) => {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) throw new HttpError(401, 'Authentication required');
    req.user = await loadUser(h.slice(7));
    if (!req.user) throw new HttpError(401, 'Invalid or expired token');
    next();
  });

  const requireRole = (role) => [requireAuth, (req, _res, next) => {
    if (req.user.role !== role) return next(new HttpError(403, `${role} role required`));
    next();
  }];

  return { loadUser, optionalAuth, requireAuth, requireRole };
}
