import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { isLocalSessionToken, verifySessionToken } from '../lib/sessionAuth.ts';

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  name: string;
  provider: 'google' | 'email';
}

export interface AuthRequest extends Request {
  user?: AuthenticatedPrincipal;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Não autorizado: token ausente.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Não autorizado: token vazio.' });
    return;
  }

  if (isLocalSessionToken(token)) {
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Não autorizado: sessão expirada ou inválida.' });
      return;
    }
    req.user = {
      uid: payload.uid,
      email: payload.email,
      name: payload.name,
      provider: 'email',
    };
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      name: decoded.name ?? '',
      provider: 'google',
    };
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Não autorizado: sessão inválida ou expirada.' });
    return;
  }
};
