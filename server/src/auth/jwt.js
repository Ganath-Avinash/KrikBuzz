import jwt from 'jsonwebtoken';

export const signToken = (user, secret) =>
  jwt.sign({ sub: user.id, role: user.role }, secret, { algorithm: 'HS256', expiresIn: '7d' });

export const verifyToken = (token, secret) => jwt.verify(token, secret, { algorithms: ['HS256'] });
