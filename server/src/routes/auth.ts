/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { z } from 'zod';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { getDb } from '../../db';
import {
  invites,
  memberships,
  organizations,
  outbox,
  passwordResets,
  sessions,
  users,
} from '../../../drizzle/schema';
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  isStrongPassword,
  randomToken,
  requireAuth,
  setSessionCookie,
  sha256,
  verifyPassword,
  writeAuditLog,
} from '../auth';
import { CREDIT } from '../../../shared/credits';

export const authRouter = Router();

const DEMO_MODE = process.env.DEMO_MODE !== 'false';

authRouter.get('/me', (req, res) => {
  res.json({
    user: req.auth ?? null,
    demoMode: DEMO_MODE,
  });
});

authRouter.post('/login', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email and password required.' } });
    return;
  }

  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user) {
    res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } });
    return;
  }

  if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
    const mins = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
    res.status(423).json({
      error: {
        code: 'ACCOUNT_LOCKED',
        message: `Account locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      },
    });
    return;
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    const nextFails = user.failedLogins + 1;
    const lockedUntil = nextFails >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await db
      .update(users)
      .set({ failedLogins: nextFails, lockedUntil })
      .where(eq(users.id, user.id));

    await writeAuditLog({
      userId: user.id,
      action: lockedUntil ? 'auth.locked' : 'auth.login_failed',
      entityType: 'user',
      entityId: user.id,
      ipAddress: req.ip,
      metadata: { failedLogins: nextFails },
    });

    if (lockedUntil) {
      res.status(423).json({
        error: {
          code: 'ACCOUNT_LOCKED',
          message: 'Too many failed attempts. Account locked for 15 minutes.',
        },
      });
      return;
    }

    res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } });
    return;
  }

  // Success: reset failure counters
  await db
    .update(users)
    .set({ failedLogins: 0, lockedUntil: null, lastSignedIn: new Date() })
    .where(eq(users.id, user.id));

  let orgId: number | null = null;
  let orgName: string | null = null;
  let role: string = user.platformRole === 'platform_admin' ? 'platform_admin' : 'owner';
  let clientIds: number[] | null = null;

  if (user.platformRole !== 'platform_admin') {
    const [mem] = await db.select().from(memberships).where(eq(memberships.userId, user.id)).limit(1);
    if (mem) {
      orgId = mem.orgId;
      role = mem.role;
      clientIds = mem.clientIdsJson ?? null;
      const [org] = await db.select().from(organizations).where(eq(organizations.id, mem.orgId)).limit(1);
      orgName = org?.name ?? null;
    }
  }

  const token = await createSession(user.id, orgId);
  setSessionCookie(req, res, token);

  await writeAuditLog({
    orgId,
    userId: user.id,
    action: 'auth.login',
    entityType: 'user',
    entityId: user.id,
    ipAddress: req.ip,
  });

  res.json({
    user: {
      userId: user.id,
      email: user.email,
      name: user.name,
      theme: user.theme,
      platformRole: user.platformRole,
      orgId,
      orgName,
      role,
      clientIds,
    },
  });
});

authRouter.post('/signup', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    email: z.string().email(),
    password: z.string().min(10),
    orgName: z.string().min(2).max(160),
    orgKind: z.enum(['agency', 'business']).default('agency'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Please complete all fields.', fields: parsed.error.flatten().fieldErrors } });
    return;
  }

  const pwErr = isStrongPassword(parsed.data.password);
  if (pwErr) {
    res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: pwErr } });
    return;
  }

  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const [uRes] = await db.insert(users).values({
    email,
    name: parsed.data.name.trim(),
    passwordHash,
    platformRole: 'user',
    theme: 'dark',
  });
  const userId = Number(uRes.insertId);

  const [oRes] = await db.insert(organizations).values({
    kind: parsed.data.orgKind,
    name: parsed.data.orgName.trim(),
    retentionJson: { audioDays: 30, transcriptDays: 180 },
    redactionJson: { phone: true, card: true, aadhaar: true, bank: true, email: true, otp: true, bleepAudio: false },
    watermarkOn: true,
    minutesUsed: 0,
    isDemo: false,
  });
  const orgId = Number(oRes.insertId);

  await db.insert(memberships).values({
    orgId,
    userId,
    role: 'owner',
  });

  const token = await createSession(userId, orgId);
  setSessionCookie(req, res, token);

  await writeAuditLog({ orgId, userId, action: 'auth.signup', entityType: 'organization', entityId: orgId });

  res.status(201).json({
    user: {
      userId,
      email,
      name: parsed.data.name.trim(),
      theme: 'dark',
      platformRole: 'user',
      orgId,
      orgName: parsed.data.orgName.trim(),
      role: 'owner',
      clientIds: null,
    },
  });
});

authRouter.post('/logout', async (req, res) => {
  const rawCookie = req.headers.cookie;
  const match = rawCookie?.match(/(?:^|;\s*)kv_session=([^;]+)/);
  if (match) {
    const db = await getDb();
    if (db) {
      await db.delete(sessions).where(eq(sessions.tokenHash, sha256(decodeURIComponent(match[1]))));
    }
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.patch('/theme', requireAuth, async (req, res) => {
  const parsed = z.object({ theme: z.enum(['dark', 'light']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid theme.' } });
    return;
  }
  const db = await getDb();
  if (db) {
    await db.update(users).set({ theme: parsed.data.theme }).where(eq(users.id, req.auth!.userId));
  }
  res.json({ theme: parsed.data.theme });
});

authRouter.post('/forgot-password', async (req, res) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let demoResetUrl: string | undefined;

  if (user) {
    const token = randomToken(24);
    await db.insert(passwordResets).values({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });
    const link = `/reset-password/${token}`;
    await db.insert(outbox).values({
      toEmail: email,
      subject: 'Reset your Kivi password',
      bodyText: `Use this single-use link (valid 30 minutes) to reset your password: ${link}\n\n${CREDIT.line}`,
      metadataJson: { kind: 'password_reset', link },
    });
    if (DEMO_MODE) demoResetUrl = link;
  }

  res.json({
    ok: true,
    message: 'If an account matches that email, a reset link has been queued.',
    demoResetUrl,
  });
});

authRouter.post('/reset-password', async (req, res) => {
  const parsed = z.object({ token: z.string().min(8), password: z.string().min(10) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Token and new password required.' } });
    return;
  }
  const pwErr = isStrongPassword(parsed.data.password);
  if (pwErr) {
    res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: pwErr } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }

  const [rec] = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.tokenHash, sha256(parsed.data.token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
    .limit(1);

  if (!rec) {
    res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'Reset link is invalid or expired.' } });
    return;
  }

  const hash = await hashPassword(parsed.data.password);
  await db.update(users).set({ passwordHash: hash, failedLogins: 0, lockedUntil: null }).where(eq(users.id, rec.userId));
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, rec.id));
  res.json({ ok: true });
});

authRouter.get('/invites/:token', async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const [inv] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.tokenHash, sha256(req.params.token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())))
    .limit(1);

  if (!inv) {
    res.status(404).json({ error: { code: 'INVALID_INVITE', message: 'Invite is invalid or expired.' } });
    return;
  }
  const [org] = await db.select().from(organizations).where(eq(organizations.id, inv.orgId)).limit(1);
  res.json({ email: inv.email, role: inv.role, orgName: org?.name ?? 'Organisation' });
});

authRouter.post('/invites/:token/accept', async (req, res) => {
  const parsed = z.object({ name: z.string().min(2), password: z.string().min(10) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Name and password required.' } });
    return;
  }
  const pwErr = isStrongPassword(parsed.data.password);
  if (pwErr) {
    res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: pwErr } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }

  const [inv] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.tokenHash, sha256(req.params.token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())))
    .limit(1);

  if (!inv) {
    res.status(400).json({ error: { code: 'INVALID_INVITE', message: 'Invite is invalid or expired.' } });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const [existing] = await db.select().from(users).where(eq(users.email, inv.email)).limit(1);
  let userId: number;
  if (existing) {
    userId = existing.id;
  } else {
    const [uRes] = await db.insert(users).values({
      email: inv.email,
      name: parsed.data.name.trim(),
      passwordHash,
      platformRole: 'user',
      theme: 'dark',
    });
    userId = Number(uRes.insertId);
  }

  await db.insert(memberships).values({
    orgId: inv.orgId,
    userId,
    role: inv.role,
    clientIdsJson: inv.clientIdsJson ?? null,
  });
  await db.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, inv.id));

  const token = await createSession(userId, inv.orgId);
  setSessionCookie(req, res, token);
  res.json({ ok: true });
});
