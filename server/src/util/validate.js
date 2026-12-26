import { HttpError } from './errors.js';

// Largest sequence number we accept from a client. Beyond this a value no longer fits Postgres
// bigint/integer columns and would surface as a 500 instead of a clean 400.
export const MAX_SEQ = 2_000_000_000;

// Parses a `since` / `after` style cursor: absent -> `fallback`, otherwise a non-negative integer.
export function parseSeq(raw, name, fallback = 0) {
  if (raw === undefined || raw === '') return fallback;
  const n = typeof raw === 'string' && /^\d{1,10}$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > MAX_SEQ) throw new HttpError(400, `\`${name}\` must be a non-negative integer`);
  return n;
}

// Postgres text cannot hold NUL bytes; an unchecked one is a guaranteed 500. Reject them up front.
export function rejectNullBytes(req, _res, next) {
  if (req.body && typeof req.body === 'object' && JSON.stringify(req.body).includes('\\u0000')) {
    return next(new HttpError(400, 'Text must not contain null characters'));
  }
  next();
}
