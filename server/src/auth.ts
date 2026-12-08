/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '../db';
import { auditLog, memberships, organizations, sessions, users } from '../../drizzle/schema';
import { hasPermission, type Permission, type Role } from '../../shared/domain';

export const KIVI_COOKIE = 'kv_session';
const SESSION_DAYS = 14;

export interface AuthContext {
  userId: number;
  email: string;
  name: string;
  theme: 'dark' | 'light';
  platformRole: 'user' | 'platform_admin';
  orgId: number | null;
  orgName: string | null;
  role: Role;
  clientIds: number[] | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      rawBody?: string;
    }
  }
}

export function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function isStrongPassword(password: string): string | null {
  if (password.length < 10) return 'Password must be at least 10 characters long.';
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  const common = ['password123', 'qwerty1234', '1234567890', 'admin12345', 'welcome123'];
  if (common.includes(password.toLowerCase())) {
    return 'Please choose a less common password.';
  }
  return null;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.protocol === 'https' ||
    req.headers['x-forwarded-proto'] === 'https' ||
    Boolean(req.headers.origin?.startsWith('https://'));

  res.cookie(KIVI_COOKIE, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.protocol === 'https' ||
    req.headers['x-forwarded-proto'] === 'https' ||
    Boolean(req.headers.origin?.startsWith('https://'));

  res.clearCookie(KIVI_COOKIE, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

export async function createSession(userId: number, orgId: number | null): Promise<string> {
  const db = await getDb();
  if (!db) throw new Error('Database unavailable');
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    userId,
    orgId,
    tokenHash: sha256(token),
    expiresAt,
  });
  return token;
}

export async function writeAuditLog(params: {
  orgId?: number | null;
  userId?: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(auditLog).values({
      orgId: params.orgId ?? null,
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId != null ? String(params.entityId) : null,
      metadataJson: params.metadata ?? {},
      ipAddress: params.ipAddress ?? null,
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to write:', err);
  }
}

export async function resolveAuth(req: Request): Promise<AuthContext | null> {
  const rawCookie = req.headers.cookie;
  if (!rawCookie) return null;
  const match = rawCookie.match(/(?:^|;\s*)kv_session=([^;]+)/);
  if (!match) return null;
  const token = decodeURIComponent(match[1]);
  const db = await getDb();
  if (!db) return null;

  const [sess] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (!sess) return null;

  const [user] = await db.select().from(users).where(eq(users.id, sess.userId)).limit(1);
  if (!user) return null;

  if (user.platformRole === 'platform_admin') {
    let orgName: string | null = null;
    if (sess.orgId) {
      const [org] = await db.select().from(organizations).where(eq(organizations.id, sess.orgId)).limit(1);
      orgName = org?.name ?? null;
    }
    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      theme: user.theme,
      platformRole: 'platform_admin',
      orgId: sess.orgId,
      orgName,
      role: 'platform_admin',
      clientIds: null,
    };
  }

  const [mem] = await db
    .select()
    .from(memberships)
    .where(
      sess.orgId
        ? and(eq(memberships.userId, user.id), eq(memberships.orgId, sess.orgId))
        : eq(memberships.userId, user.id),
    )
    .limit(1);

  if (!mem) return null;

  const [org] = await db.select().from(organizations).where(eq(organizations.id, mem.orgId)).limit(1);

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    theme: user.theme,
    platformRole: 'user',
    orgId: mem.orgId,
    orgName: org?.name ?? null,
    role: mem.role,
    clientIds: mem.clientIdsJson ?? null,
  };
}

export async function attachAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const ctx = await resolveAuth(req);
    if (ctx) req.auth = ctx;
  } catch (err) {
    console.warn('[Auth] resolveAuth error:', err);
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' } });
    return;
  }
  next();
}

export function requireOrg(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' } });
    return;
  }
  if (!req.auth.orgId) {
    res.status(403).json({ error: { code: 'NO_ORG', message: 'No active organisation selected.' } });
    return;
  }
  next();
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' } });
      return;
    }
    if (!hasPermission(req.auth.role, permission)) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: `Your role (${req.auth.role}) does not have permission for ${permission}.`,
        },
      });
      return;
    }
    next();
  };
}

export function requirePlatformAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.platformRole !== 'platform_admin') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Platform admin access required.' } });
    return;
  }
  next();
}
