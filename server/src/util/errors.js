// Small HTTP error type so routes can `throw new HttpError(409, 'msg')`.
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (typeof err?.code === 'string' && err.code.startsWith('22')) return res.status(400).json({ error: 'Invalid input' }); // Postgres data exception: bad client value, not a server fault
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
