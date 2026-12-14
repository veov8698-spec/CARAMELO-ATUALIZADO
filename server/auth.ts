import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SESSION_COOKIE_NAME = 'caramelo_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SCRYPT_KEYLEN = 64;

export interface AuthTokenPayload {
  sub: string;
  role: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

export function validateAuthEnvironment(): void {
  const configured = process.env.AUTH_SECRET?.trim();
  if (process.env.NODE_ENV === 'production' && (!configured || configured.length < 16)) {
    console.warn(
      '⚠️ [AUTH] AUTH_SECRET ausente ou menor que 16 caracteres em produção! Sessões e logins falharão até configurar AUTH_SECRET no .env.',
    );
  }
}

function getSessionSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET deve estar configurado com >= 16 caracteres em produção.');
  }
  const devSeed = process.env.DATABASE_URL || 'caramelo_run_dev_secret_local';
  return crypto.createHash('sha256').update(`caramelo_session::${devSeed}`).digest('hex');
}

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(
  plainPassword: string,
  storedPassword: string | null | undefined,
): { valid: boolean; needsRehash: boolean } {
  if (!plainPassword || !storedPassword) {
    return { valid: false, needsRehash: false };
  }

  if (storedPassword.startsWith('scrypt$')) {
    const parts = storedPassword.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return { valid: false, needsRehash: false };
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(plainPassword, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) return { valid: false, needsRehash: false };
    return {
      valid: crypto.timingSafeEqual(actualBuf, expectedBuf),
      needsRehash: false,
    };
  }

  // Compatibilidade controlada com contas antigas sem hash salvo no banco
  const a = Buffer.from(plainPassword, 'utf8');
  const b = Buffer.from(storedPassword, 'utf8');
  if (a.length !== b.length) return { valid: false, needsRehash: false };
  const valid = crypto.timingSafeEqual(a, b);
  return { valid, needsRehash: valid };
}

export function signSessionToken(payload: { sub: string; role: string }, ttlMs = SESSION_TTL_MS): string {
  const body: AuthTokenPayload = {
    sub: payload.sub,
    role: payload.role,
    exp: Date.now() + ttlMs,
  };
  const encodedBody = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedBody)
    .digest('base64url');
  return `${encodedBody}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): AuthTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encodedBody = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encodedBody || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encodedBody)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(encodedBody, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!decoded?.sub || !decoded?.role || typeof decoded.exp !== 'number') return null;
    if (Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === 'string' && cookieHeader.length > 0) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const eqIdx = part.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = part.slice(0, eqIdx).trim();
      if (key === SESSION_COOKIE_NAME) {
        try {
          return decodeURIComponent(part.slice(eqIdx + 1).trim());
        } catch {
          return part.slice(eqIdx + 1).trim();
        }
      }
    }
  }
  return null;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export function sanitizeUserForClient<T extends Record<string, any>>(user: T): Omit<T, 'senha'> {
  const { senha: _omitted, ...safeUser } = user;
  return safeUser;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }
  req.authUser = payload;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const role = req.authUser?.role;
  if (role !== 'admin' && role !== 'root') {
    res.status(403).json({ error: 'Acesso restrito a administradores.' });
    return;
  }
  next();
}

export function isSelfOrAdmin(authUser: AuthTokenPayload | undefined, targetUserId: string): boolean {
  if (!authUser) return false;
  if (authUser.role === 'admin' || authUser.role === 'root') return true;
  return authUser.sub === targetUserId;
}

export function verifyAsaasWebhookToken(
  providedToken: string | undefined,
  configuredToken: string | undefined,
  envMode: string | undefined,
): boolean {
  const expected = configuredToken?.trim();
  if (!expected) {
    // Em produção exige token configurado; em sandbox/dev sem token configurado permite fluxo de teste local
    return envMode !== 'production' && process.env.NODE_ENV !== 'production';
  }
  if (!providedToken) return false;
  const a = Buffer.from(providedToken.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
