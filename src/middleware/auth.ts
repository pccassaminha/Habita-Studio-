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

export const SESSION_COOKIE_NAME = 'habita_session';

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export function extractAuthToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  const cookieToken = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
  return cookieToken ? cookieToken.trim() : '';
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractAuthToken(req);
  if (!token) {
    res.status(401).json({ error: 'Não autorizado: token ausente.' });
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
