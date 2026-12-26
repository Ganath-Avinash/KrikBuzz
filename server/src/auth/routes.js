import { Router } from 'express';
import { hashPassword, verifyPassword } from './password.js';
import { signToken } from './jwt.js';
import { HttpError, wrap } from '../util/errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role });

export function authRoutes({ pool, config, auth }) {
  const r = Router();

  r.post('/signup', wrap(async (req, res) => {
    const { email, password, name } = req.body || {};
    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim()) || email.length > 200) throw new HttpError(400, 'A valid email is required');
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters');
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) throw new HttpError(400, 'Name is required (max 60 characters)');
    const hash = await hashPassword(password);
    try {
      // Role is always 'fan' here. Clients cannot choose a role; admins are seeded server-side.
      const { rows } = await pool.query(
        `INSERT INTO users(email,name,password_hash,role) VALUES ($1,$2,$3,'fan') RETURNING id,email,name,role`,
        [email.trim().toLowerCase(), name.trim(), hash]);
      res.status(201).json({ token: signToken(rows[0], config.jwtSecret), user: publicUser(rows[0]) });
    } catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'An account with this email already exists');
      throw e;
    }
  }));

  r.post('/login', wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Email and password are required');
    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.trim().toLowerCase()]);
    const u = rows[0];
    // Same error for unknown email and wrong password, so accounts cannot be enumerated.
    if (!u || !(await verifyPassword(password, u.password_hash))) throw new HttpError(401, 'Invalid email or password');
    res.json({ token: signToken(u, config.jwtSecret), user: publicUser(u) });
  }));

  r.get('/me', auth.requireAuth, (req, res) => res.json({ user: req.user }));

  return r;
}

// Creates the admin account from env on boot (idempotent; also repairs the role).
export async function seedAdmin(pool, config) {
  if (!config.adminEmail || !config.adminPassword) return;
  const hash = await hashPassword(config.adminPassword);
  await pool.query(
    `INSERT INTO users(email,name,password_hash,role) VALUES ($1,'Admin',$2,'admin')
     ON CONFLICT (email) DO UPDATE SET role='admin'`, [config.adminEmail, hash]);
}

// Demo/test fan so reviewers can log in without signing up. Only when SEED_DEMO_FAN=true.
export async function seedDemoFan(pool, config) {
  if (!config.seedDemoFan) return;
  const hash = await hashPassword('FanPass123');
  await pool.query(
    `INSERT INTO users(email,name,password_hash,role) VALUES ('fan@krikbuzz.test','Demo Fan',$1,'fan')
     ON CONFLICT (email) DO NOTHING`, [hash]);
}
