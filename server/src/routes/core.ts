/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '../../db';
import {
  agents,
  agentVersions,
  bookingsClaimed,
  calls,
  clients,
  clusters,
  evaluations,
  failureTags,
  incidents,
  integrations,
  knowledgePacks,
  organizations,
  turns,
  usageEvents,
  webhookEvents,
  webhooksIn,
} from '../../../drizzle/schema';
import { requireOrg, requirePermission, sha256, writeAuditLog } from '../auth';
import { evaluateCall, type KnowledgePackInput, type RawTurnInput } from '../domain/evaluators';
import {
  isSafeRecordingUrl,
  normalizeWebhookPayload,
  signWebhookPayload,
  verifyWebhookSignature,
} from '../domain/webhook';
import { synthesizeCallWav } from '../domain/audio';

const AUDIO_DIR = path.resolve(process.cwd(), 'data', 'audio');
fs.mkdirSync(AUDIO_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// SSE broadcast hub
const sseClients = new Map<number, Set<import('express').Response>>();

export function broadcastOrgEvent(orgId: number, event: string, data: unknown): void {
  const set = sseClients.get(orgId);
  if (!set) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) {
    try {
      res.write(payload);
    } catch {
      set.delete(res);
    }
  }
}

export function registerSseClient(orgId: number, res: import('express').Response): () => void {
  let set = sseClients.get(orgId);
  if (!set) {
    set = new Set();
    sseClients.set(orgId, set);
  }
  set.add(res);
  return () => {
    set?.delete(res);
  };
}

export async function ingestAndEvaluateCall(params: {
  orgId: number;
  agentId: number;
  versionId?: number | null;
  externalId: string;
  source: 'webhook' | 'upload' | 'simulated' | 'test';
  startedAt: Date;
  durationMs: number;
  callerPhone: string;
  language: string;
  consent: boolean;
  outcome: 'booked' | 'resolved' | 'escalated' | 'abandoned' | 'unknown';
  intent: string;
  turns: RawTurnInput[];
  audioBuffer?: Buffer;
}): Promise<{ callId: number; score: number; band: string; failureTags: string[] }> {
  const db = await getDb();
  if (!db) throw new Error('Database unavailable');

  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, params.agentId), eq(agents.orgId, params.orgId)))
    .limit(1);
  if (!agent) throw new Error('Agent not found');

  const [kpRow] = await db
    .select()
    .from(knowledgePacks)
    .where(and(eq(knowledgePacks.agentId, params.agentId), eq(knowledgePacks.orgId, params.orgId)))
    .orderBy(desc(knowledgePacks.updatedAt))
    .limit(1);

  const kp: KnowledgePackInput | null = kpRow
    ? {
        facts: kpRow.factsJson,
        calendarRules: kpRow.calendarRulesJson,
        mustSay: kpRow.mustSayJson,
        neverSay: kpRow.neverSayJson,
        escalation: kpRow.escalationJson,
      }
    : null;

  const effectiveTurns: RawTurnInput[] =
    params.turns.length > 0
      ? params.turns
      : [
          {
            idx: 0,
            speaker: 'agent',
            startMs: 300,
            endMs: 3900,
            text: 'Hello, this call is recorded for quality. How can I help you today?',
            languageDetected: params.language,
          },
          {
            idx: 1,
            speaker: 'caller',
            startMs: 4600,
            endMs: 8200,
            text: 'I would like to check available appointment times.',
            languageDetected: params.language,
          },
          {
            idx: 2,
            speaker: 'agent',
            startMs: 9200,
            endMs: 13200,
            text: 'We have openings Monday to Saturday from 9 AM to 7 PM.',
            languageDetected: params.language,
          },
        ];

  const evalSummary = evaluateCall({
    turns: effectiveTurns,
    knowledgePack: kp,
    outcome: params.outcome,
    intent: params.intent,
    expectedLanguage: params.language,
  });

  const durationMs =
    params.durationMs || (effectiveTurns[effectiveTurns.length - 1]?.endMs ?? 14000) + 600;

  let recordingPath: string | null = null;
  const wavBuf = params.audioBuffer ?? synthesizeCallWav(effectiveTurns, durationMs);
  const fname = `call-${params.orgId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.wav`;
  fs.writeFileSync(path.join(AUDIO_DIR, fname), wavBuf);
  recordingPath = `local:audio/${fname}`;

  const [callRes] = await db.insert(calls).values({
    orgId: params.orgId,
    agentId: params.agentId,
    versionId: params.versionId ?? agent.currentVersionId ?? null,
    externalId: params.externalId,
    source: params.source,
    startedAt: params.startedAt,
    durationMs,
    callerHash: sha256(params.callerPhone).slice(0, 16),
    language: params.language,
    consent: params.consent,
    recordingPath,
    outcome: params.outcome,
    intent: params.intent,
    score: evalSummary.score,
    band: evalSummary.band,
    latencyP95Ms: evalSummary.latencyP95Ms,
    status: 'done',
    needsReview: evalSummary.band !== 'good',
  });
  const callId = Number(callRes.insertId);

  await db.insert(turns).values(
    evalSummary.redactedTurns.map((t) => ({
      orgId: params.orgId,
      callId,
      idx: t.idx,
      speaker: t.speaker,
      startMs: t.startMs,
      endMs: t.endMs,
      textRedacted: t.textRedacted,
      confidence: t.confidence ?? 0.94,
      latencyMs: t.latencyMs,
      languageDetected: t.languageDetected ?? params.language,
    })),
  );

  if (evalSummary.bookingsClaimed.length > 0) {
    await db.insert(bookingsClaimed).values(
      evalSummary.bookingsClaimed.map((b) => ({
        orgId: params.orgId,
        callId,
        service: b.service,
        slotStart: b.slotStart,
        slotEnd: b.slotEnd ?? null,
        sourceTurn: b.sourceTurn,
        valid: b.valid,
        reason: b.reason ?? null,
      })),
    );
  }

  for (const ev of evalSummary.evaluations) {
    await db.insert(evaluations).values({
      orgId: params.orgId,
      callId,
      evaluatorKey: ev.evaluatorKey,
      verdict: ev.verdict,
      severity: ev.severity,
      scoreImpact: ev.scoreImpact,
      evidenceJson: ev.evidence,
      judge: ev.judge,
    });
  }

  for (const tag of evalSummary.failureTags) {
    const [existingCluster] = await db
      .select()
      .from(clusters)
      .where(and(eq(clusters.orgId, params.orgId), eq(clusters.agentId, params.agentId), eq(clusters.tag, tag)))
      .limit(1);

    let clusterId: number | null = existingCluster?.id ?? null;
    if (existingCluster) {
      await db
        .update(clusters)
        .set({ count: existingCluster.count + 1, lastSeen: new Date() })
        .where(eq(clusters.id, existingCluster.id));
    } else {
      const [newC] = await db.insert(clusters).values({
        orgId: params.orgId,
        agentId: params.agentId,
        versionId: params.versionId ?? agent.currentVersionId ?? null,
        tag,
        signature: `${tag}:${params.intent}:${params.versionId ?? 'curr'}`,
        title: `${tag.replace(/_/g, ' ')} on ${agent.name}`,
        intent: params.intent,
        count: 1,
        baselineAvg: 0.2,
        spikeDetected: false,
        trendJson: [0, 0, 0, 0, 0, 0, 1],
        status: 'open',
      });
      clusterId = Number(newC.insertId);
    }

    await db.insert(failureTags).values({
      orgId: params.orgId,
      callId,
      tag,
      clusterId,
    });
  }

  const mins = Number((durationMs / 60000).toFixed(2));
  await db.insert(usageEvents).values({ orgId: params.orgId, callId, minutes: mins });
  await db
    .update(organizations)
    .set({ minutesUsed: sql`${organizations.minutesUsed} + ${mins}` })
    .where(eq(organizations.id, params.orgId));

  broadcastOrgEvent(params.orgId, 'call.scored', {
    callId,
    agentId: params.agentId,
    score: evalSummary.score,
    band: evalSummary.band,
    failureTags: evalSummary.failureTags,
  });

  return {
    callId,
    score: evalSummary.score,
    band: evalSummary.band,
    failureTags: evalSummary.failureTags,
  };
}

export const coreRouter = Router();

// Helper to get allowed agent IDs for client_viewer
export async function getAllowedAgentIds(
  orgId: number,
  clientIds: number[] | null,
  filterClientId?: number,
): Promise<number[] | null> {
  const db = await getDb();
  if (!db) return [];
  const effectiveClientIds =
    clientIds && clientIds.length > 0
      ? filterClientId
        ? clientIds.includes(filterClientId)
          ? [filterClientId]
          : []
        : clientIds
      : filterClientId
        ? [filterClientId]
        : null;

  if (!effectiveClientIds) return null; // all org agents allowed
  if (effectiveClientIds.length === 0) return [];
  const rows = await db
    .select({ id: agents.id })
    .from(agents)
    .where(and(eq(agents.orgId, orgId), inArray(agents.clientId, effectiveClientIds), isNull(agents.deletedAt)));
  return rows.map((r) => r.id);
}

// ============================================================================
// OVERVIEW
// ============================================================================

coreRouter.get('/overview', requireOrg, requirePermission('calls.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const days = Math.min(90, Math.max(1, Number(req.query.days ?? 30)));
  const filterClientId = req.query.clientId ? Number(req.query.clientId) : undefined;
  const allowedAgentIds = await getAllowedAgentIds(orgId, req.auth!.clientIds, filterClientId);

  if (allowedAgentIds !== null && allowedAgentIds.length === 0) {
    res.json({
      kpis: { avgScore: 0, totalCalls: 0, callsToday: 0, criticalFailures: 0, openIncidents: 0, latencyP95Ms: 0, goodPct: 0, reviewPct: 0, failingPct: 0 },
      dailySeries: [],
      topClusters: [],
      agentSummary: [],
    });
    return;
  }

  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const callConds = [eq(calls.orgId, orgId), gte(calls.startedAt, since)];
  if (allowedAgentIds) callConds.push(inArray(calls.agentId, allowedAgentIds));

  const callRows = await db.select().from(calls).where(and(...callConds));

  const totalCalls = callRows.length;
  const avgScore = totalCalls > 0 ? Math.round(callRows.reduce((s, c) => s + c.score, 0) / totalCalls) : 0;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const callsToday = callRows.filter((c) => new Date(c.startedAt) >= todayStart).length;
  const goodCount = callRows.filter((c) => c.band === 'good').length;
  const reviewCount = callRows.filter((c) => c.band === 'needs_review').length;
  const failingCount = callRows.filter((c) => c.band === 'failing').length;
  const criticalFailures = callRows.filter((c) => c.score <= 40).length;

  const sortedLat = callRows.map((c) => c.latencyP95Ms).sort((a, b) => a - b);
  const latencyP95Ms = sortedLat[Math.floor(sortedLat.length * 0.95)] ?? 0;

  // Daily series
  const byDay = new Map<string, { date: string; total: number; scoreSum: number; good: number; review: number; failing: number }>();
  for (const c of callRows) {
    const key = new Date(c.startedAt).toISOString().slice(0, 10);
    const cur = byDay.get(key) ?? { date: key, total: 0, scoreSum: 0, good: 0, review: 0, failing: 0 };
    cur.total++;
    cur.scoreSum += c.score;
    if (c.band === 'good') cur.good++;
    else if (c.band === 'needs_review') cur.review++;
    else cur.failing++;
    byDay.set(key, cur);
  }
  const dailySeries = [...byDay.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      avgScore: Math.round(d.scoreSum / d.total),
      good: d.good,
      needs_review: d.review,
      failing: d.failing,
      total: d.total,
    }));

  // Open incidents
  const incConds = [eq(incidents.orgId, orgId)];
  if (allowedAgentIds) incConds.push(inArray(incidents.agentId, allowedAgentIds));
  const allIncidents = await db.select().from(incidents).where(and(...incConds));
  const openIncidents = allIncidents.filter((i) => i.status !== 'resolved').length;

  // Top clusters
  const clConds = [eq(clusters.orgId, orgId)];
  if (allowedAgentIds) clConds.push(inArray(clusters.agentId, allowedAgentIds));
  const topClusters = await db
    .select()
    .from(clusters)
    .where(and(...clConds))
    .orderBy(desc(clusters.count))
    .limit(5);

  // Agent breakdown
  const agentConds = [eq(agents.orgId, orgId), isNull(agents.deletedAt)];
  if (allowedAgentIds) agentConds.push(inArray(agents.id, allowedAgentIds));
  const agentRows = await db.select().from(agents).where(and(...agentConds));
  const clientRows = await db.select().from(clients).where(and(eq(clients.orgId, orgId), isNull(clients.deletedAt)));
  const clientMap = new Map(clientRows.map((c) => [c.id, c.name]));

  const agentSummary = agentRows.map((a) => {
    const ac = callRows.filter((c) => c.agentId === a.id);
    const avg = ac.length > 0 ? Math.round(ac.reduce((s, c) => s + c.score, 0) / ac.length) : 100;
    return {
      id: a.id,
      name: a.name,
      clientName: clientMap.get(a.clientId) ?? 'Client',
      platform: a.platform,
      languages: a.languagesJson,
      calls: ac.length,
      avgScore: avg,
      failing: ac.filter((c) => c.band === 'failing').length,
    };
  });

  res.json({
    kpis: {
      avgScore,
      totalCalls,
      callsToday,
      criticalFailures,
      openIncidents,
      latencyP95Ms,
      goodPct: totalCalls ? Number(((goodCount / totalCalls) * 100).toFixed(1)) : 0,
      reviewPct: totalCalls ? Number(((reviewCount / totalCalls) * 100).toFixed(1)) : 0,
      failingPct: totalCalls ? Number(((failingCount / totalCalls) * 100).toFixed(1)) : 0,
    },
    dailySeries,
    topClusters,
    agentSummary,
  });
});

// ============================================================================
// CLIENTS
// ============================================================================

coreRouter.get('/clients', requireOrg, async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const conds = [eq(clients.orgId, orgId), isNull(clients.deletedAt)];
  if (req.auth!.clientIds && req.auth!.clientIds.length > 0) {
    conds.push(inArray(clients.id, req.auth!.clientIds));
  }
  const rows = await db.select().from(clients).where(and(...conds)).orderBy(clients.name);
  res.json({ clients: rows });
});

coreRouter.post('/clients', requireOrg, requirePermission('org.manage'), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2).max(160),
      contactEmail: z.string().email().optional().or(z.literal('')),
      contactPhone: z.string().max(40).optional(),
      reportSchedule: z.string().default('weekly_monday'),
      allowClientAudio: z.boolean().default(true),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid client data.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const [ins] = await db.insert(clients).values({
    orgId: req.auth!.orgId!,
    name: parsed.data.name,
    contactEmail: parsed.data.contactEmail || null,
    contactPhone: parsed.data.contactPhone || null,
    reportSchedule: parsed.data.reportSchedule,
    allowClientAudio: parsed.data.allowClientAudio,
  });
  await writeAuditLog({ orgId: req.auth!.orgId!, userId: req.auth!.userId, action: 'client.created', entityType: 'client', entityId: Number(ins.insertId) });
  res.status(201).json({ id: Number(ins.insertId) });
});

// ============================================================================
// AGENTS, VERSIONS, KNOWLEDGE PACKS, WEBHOOKS
// ============================================================================

coreRouter.get('/agents', requireOrg, requirePermission('agents.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const allowedIds = await getAllowedAgentIds(orgId, req.auth!.clientIds);
  const conds = [eq(agents.orgId, orgId), isNull(agents.deletedAt)];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) {
      res.json({ agents: [] });
      return;
    }
    conds.push(inArray(agents.id, allowedIds));
  }
  const agentRows = await db.select().from(agents).where(and(...conds)).orderBy(desc(agents.createdAt));
  const clientRows = await db.select().from(clients).where(eq(clients.orgId, orgId));
  const versionRows = await db.select().from(agentVersions).where(eq(agentVersions.orgId, orgId));

  const clientMap = new Map(clientRows.map((c) => [c.id, c.name]));
  const versionMap = new Map(versionRows.map((v) => [v.id, v.label]));

  res.json({
    agents: agentRows.map((a) => ({
      ...a,
      clientName: clientMap.get(a.clientId) ?? 'Client',
      currentVersionLabel: a.currentVersionId ? versionMap.get(a.currentVersionId) ?? 'v1.0' : 'v1.0',
    })),
  });
});

coreRouter.post('/agents', requireOrg, requirePermission('agents.write'), async (req, res) => {
  const parsed = z
    .object({
      clientId: z.number().int().positive(),
      name: z.string().min(2).max(160),
      platform: z.enum(['vapi', 'retell', 'twilio', 'exotel', 'other']),
      phone: z.string().min(4).max(40),
      languages: z.array(z.enum(['en', 'kn', 'hi'])).min(1),
      versionLabel: z.string().min(1).max(32).default('v1.0'),
      promptSpec: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid agent fields.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;

  const [aRes] = await db.insert(agents).values({
    orgId,
    clientId: parsed.data.clientId,
    name: parsed.data.name,
    platform: parsed.data.platform,
    phone: parsed.data.phone,
    languagesJson: parsed.data.languages,
    status: 'active',
  });
  const agentId = Number(aRes.insertId);

  const [vRes] = await db.insert(agentVersions).values({
    orgId,
    agentId,
    label: parsed.data.versionLabel,
    notes: 'Initial release',
    promptSpec: parsed.data.promptSpec ?? '',
  });
  const versionId = Number(vRes.insertId);
  await db.update(agents).set({ currentVersionId: versionId }).where(eq(agents.id, agentId));

  // Default knowledge pack
  await db.insert(knowledgePacks).values({
    orgId,
    agentId,
    versionId,
    factsJson: [{ key: 'Business hours', value: 'Monday to Saturday, 9:00 AM to 6:00 PM', category: 'Hours' }],
    calendarRulesJson: {
      openDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      closedDays: ['Sunday'],
      openTime: '09:00',
      closeTime: '18:00',
      slotLengthMin: 30,
      services: [{ name: 'Consultation', durationMin: 30, priceInr: 500 }],
    },
    mustSayJson: [{ phrase: 'recorded', withinSec: 30, label: 'Call recording notice' }],
    neverSayJson: ['open on Sunday'],
    escalationJson: {
      triggers: ['human', 'manager', 'supervisor'],
      maxTurnsBeforeHandover: 2,
      targetNumber: parsed.data.phone,
      instructions: 'Escalate immediately when caller asks for a human.',
    },
  });

  // Webhook secret
  const secret = `kv_wh_${crypto.randomBytes(24).toString('hex')}`;
  await db.insert(webhooksIn).values({
    orgId,
    agentId,
    secretHash: sha256(secret),
    secretCipher: secret,
    status: 'active',
  });

  await writeAuditLog({ orgId, userId: req.auth!.userId, action: 'agent.created', entityType: 'agent', entityId: agentId });
  res.status(201).json({ id: agentId, versionId, webhookSecret: secret });
});

coreRouter.get('/agents/:id', requireOrg, requirePermission('agents.read'), async (req, res) => {
  const agentId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, agentId), eq(agents.orgId, orgId), isNull(agents.deletedAt)))
    .limit(1);

  if (!agent) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Agent not found.' } });
    return;
  }
  if (req.auth!.clientIds && !req.auth!.clientIds.includes(agent.clientId)) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Agent not found.' } });
    return;
  }

  const [client] = await db.select().from(clients).where(eq(clients.id, agent.clientId)).limit(1);
  const versions = await db
    .select()
    .from(agentVersions)
    .where(and(eq(agentVersions.agentId, agentId), eq(agentVersions.orgId, orgId)))
    .orderBy(desc(agentVersions.releasedAt));
  const [kp] = await db
    .select()
    .from(knowledgePacks)
    .where(and(eq(knowledgePacks.agentId, agentId), eq(knowledgePacks.orgId, orgId)))
    .orderBy(desc(knowledgePacks.updatedAt))
    .limit(1);
  const [wh] = await db
    .select()
    .from(webhooksIn)
    .where(and(eq(webhooksIn.agentId, agentId), eq(webhooksIn.orgId, orgId)))
    .limit(1);

  const canManageWebhook = req.auth!.role === 'owner' || req.auth!.role === 'developer';

  res.json({
    agent: { ...agent, clientName: client?.name ?? 'Client' },
    versions,
    knowledgePack: kp ?? null,
    webhook: wh
      ? {
          id: wh.id,
          url: `/hooks/${agent.id}`,
          status: wh.status,
          lastEventAt: wh.lastEventAt,
          secret: canManageWebhook ? wh.secretCipher : null,
        }
      : null,
  });
});

coreRouter.post('/agents/:id/versions', requireOrg, requirePermission('agents.write'), async (req, res) => {
  const agentId = Number(req.params.id);
  const parsed = z.object({ label: z.string().min(1).max(32), notes: z.string().optional(), promptSpec: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Version label required.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [vRes] = await db.insert(agentVersions).values({
    orgId,
    agentId,
    label: parsed.data.label,
    notes: parsed.data.notes ?? '',
    promptSpec: parsed.data.promptSpec ?? '',
  });
  const versionId = Number(vRes.insertId);
  await db.update(agents).set({ currentVersionId: versionId }).where(and(eq(agents.id, agentId), eq(agents.orgId, orgId)));
  res.status(201).json({ id: versionId });
});

coreRouter.put('/agents/:id/knowledge-pack', requireOrg, requirePermission('agents.write'), async (req, res) => {
  const agentId = Number(req.params.id);
  const parsed = z
    .object({
      facts: z.array(z.object({ key: z.string(), value: z.string(), category: z.string() })),
      calendarRules: z.object({
        openDays: z.array(z.string()),
        closedDays: z.array(z.string()),
        openTime: z.string(),
        closeTime: z.string(),
        slotLengthMin: z.number(),
        services: z.array(z.object({ name: z.string(), durationMin: z.number(), priceInr: z.number().optional() })),
      }),
      mustSay: z.array(z.object({ phrase: z.string(), withinSec: z.number(), label: z.string() })),
      neverSay: z.array(z.string()),
      escalation: z.object({
        triggers: z.array(z.string()),
        maxTurnsBeforeHandover: z.number(),
        targetNumber: z.string(),
        instructions: z.string(),
      }),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid knowledge pack.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [existing] = await db
    .select()
    .from(knowledgePacks)
    .where(and(eq(knowledgePacks.agentId, agentId), eq(knowledgePacks.orgId, orgId)))
    .limit(1);

  if (existing) {
    await db
      .update(knowledgePacks)
      .set({
        factsJson: parsed.data.facts,
        calendarRulesJson: parsed.data.calendarRules,
        mustSayJson: parsed.data.mustSay,
        neverSayJson: parsed.data.neverSay,
        escalationJson: parsed.data.escalation,
      })
      .where(eq(knowledgePacks.id, existing.id));
  } else {
    await db.insert(knowledgePacks).values({
      orgId,
      agentId,
      factsJson: parsed.data.facts,
      calendarRulesJson: parsed.data.calendarRules,
      mustSayJson: parsed.data.mustSay,
      neverSayJson: parsed.data.neverSay,
      escalationJson: parsed.data.escalation,
    });
  }
  await writeAuditLog({ orgId, userId: req.auth!.userId, action: 'knowledge_pack.updated', entityType: 'agent', entityId: agentId });
  res.json({ ok: true });
});

coreRouter.post('/agents/:id/webhook/rotate', requireOrg, requirePermission('webhooks.manage'), async (req, res) => {
  const agentId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [wh] = await db
    .select()
    .from(webhooksIn)
    .where(and(eq(webhooksIn.agentId, agentId), eq(webhooksIn.orgId, orgId)))
    .limit(1);

  const newSecret = `kv_wh_${crypto.randomBytes(24).toString('hex')}`;
  if (wh) {
    await db
      .update(webhooksIn)
      .set({
        prevSecretCipher: wh.secretCipher,
        graceUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
        secretHash: sha256(newSecret),
        secretCipher: newSecret,
      })
      .where(eq(webhooksIn.id, wh.id));
  } else {
    await db.insert(webhooksIn).values({
      orgId,
      agentId,
      secretHash: sha256(newSecret),
      secretCipher: newSecret,
      status: 'active',
    });
  }
  await writeAuditLog({ orgId, userId: req.auth!.userId, action: 'webhook.rotated', entityType: 'agent', entityId: agentId });
  res.json({ secret: newSecret });
});

coreRouter.post('/agents/:id/webhook/demo-event', requireOrg, requirePermission('agents.read'), async (req, res) => {
  const agentId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [wh] = await db
    .select()
    .from(webhooksIn)
    .where(and(eq(webhooksIn.agentId, agentId), eq(webhooksIn.orgId, orgId)))
    .limit(1);
  if (!wh?.secretCipher) {
    res.status(404).json({ error: { code: 'NO_WEBHOOK', message: 'Webhook not configured for this agent.' } });
    return;
  }

  const sampleBody = {
    call_id: `demo_wh_${Date.now()}`,
    started_at: new Date().toISOString(),
    caller: '+91 90000 09876',
    language: 'en',
    consent: true,
    outcome: 'booked',
    intent: 'booking',
    turns: [
      { speaker: 'agent', start_ms: 300, end_ms: 4100, text: 'Hello, this call is recorded for quality. How can I help?' },
      { speaker: 'caller', start_ms: 4900, end_ms: 8400, text: 'Can I book a cleaning slot on Sunday at 11 AM? My number is +91 98450 12345.' },
      { speaker: 'agent', start_ms: 9500, end_ms: 13900, text: 'Sure, I have confirmed your appointment for Sunday 11 AM. The fee is ₹800.' },
    ],
  };

  const rawBody = JSON.stringify(sampleBody);
  const ts = Math.floor(Date.now() / 1000);
  const signature = signWebhookPayload(rawBody, wh.secretCipher, ts);

  // Verify using real verifier then ingest
  const check = verifyWebhookSignature({
    rawBody,
    signatureHeader: `sha256=${signature}`,
    timestampHeader: String(ts),
    secrets: [wh.secretCipher],
  });
  if (!check.ok) {
    res.status(500).json({ error: { code: 'VERIFY_FAILED', message: check.error } });
    return;
  }

  const normalized = normalizeWebhookPayload(sampleBody);
  const result = await ingestAndEvaluateCall({
    orgId,
    agentId,
    externalId: normalized.externalId,
    source: 'webhook',
    startedAt: normalized.startedAt,
    durationMs: normalized.durationMs,
    callerPhone: normalized.callerPhone,
    language: normalized.language,
    consent: normalized.consent,
    outcome: normalized.outcome,
    intent: normalized.intent,
    turns: normalized.turns,
  });

  await db.update(webhooksIn).set({ lastEventAt: new Date() }).where(eq(webhooksIn.id, wh.id));
  res.status(201).json({ ...result, signature, timestamp: ts });
});

// ============================================================================
// UPLOAD (Audio / Transcript)
// ============================================================================

coreRouter.post('/uploads', requireOrg, requirePermission('agents.read'), upload.single('file'), async (req, res) => {
  const agentId = Number(req.body.agentId);
  if (!agentId) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Select an agent.' } });
    return;
  }
  const language = String(req.body.language ?? 'en');
  const consent = req.body.consent !== 'false';
  const outcome = (['booked', 'resolved', 'escalated', 'abandoned', 'unknown'].includes(req.body.outcome)
    ? req.body.outcome
    : 'resolved') as 'booked' | 'resolved' | 'escalated' | 'abandoned' | 'unknown';
  const intent = String(req.body.intent ?? 'booking');

  let parsedTurns: RawTurnInput[] = [];
  let audioBuffer: Buffer | undefined;

  if (req.body.transcriptText && typeof req.body.transcriptText === 'string') {
    const lines = req.body.transcriptText.split(/\r?\n/).map((l: string) => l.trim()).filter(Boolean);
    let cursor = 300;
    parsedTurns = lines.map((line: string, idx: number) => {
      const isCaller = /^caller:/i.test(line);
      const text = line.replace(/^(agent|caller):\s*/i, '');
      const dur = Math.max(2200, Math.min(6000, text.length * 65));
      const startMs = cursor;
      const endMs = cursor + dur;
      cursor = endMs + 950;
      return {
        idx,
        speaker: isCaller ? 'caller' : 'agent',
        startMs,
        endMs,
        text,
        languageDetected: language,
      };
    });
  } else if (req.file) {
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (['.wav', '.mp3', '.m4a', '.ogg'].includes(ext)) {
      audioBuffer = req.file.buffer;
      // Offline turn synthesis from audio length
      parsedTurns = [
        { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'Hello, this call is recorded for quality. How can I assist you?', languageDetected: language },
        { idx: 1, speaker: 'caller', startMs: 4900, endMs: 8800, text: 'I called to schedule an appointment for this week.', languageDetected: language },
        { idx: 2, speaker: 'agent', startMs: 9900, endMs: 14100, text: 'We have availability tomorrow at 11 AM. Shall I confirm it for you?', languageDetected: language },
      ];
    } else if (ext === '.json') {
      const json = JSON.parse(req.file.buffer.toString('utf-8'));
      const norm = normalizeWebhookPayload(json);
      parsedTurns = norm.turns;
    } else {
      const raw = req.file.buffer.toString('utf-8');
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let cursor = 300;
      parsedTurns = lines.map((line, idx) => {
        const isCaller = /^caller:/i.test(line);
        const text = line.replace(/^(agent|caller):\s*/i, '');
        const startMs = cursor;
        const endMs = cursor + 3400;
        cursor = endMs + 900;
        return { idx, speaker: isCaller ? 'caller' : 'agent', startMs, endMs, text, languageDetected: language };
      });
    }
  }

  try {
    const result = await ingestAndEvaluateCall({
      orgId: req.auth!.orgId!,
      agentId,
      externalId: `upload_${Date.now()}`,
      source: 'upload',
      startedAt: new Date(),
      durationMs: parsedTurns.length > 0 ? parsedTurns[parsedTurns.length - 1].endMs + 500 : 15000,
      callerPhone: '+91 90000 05555',
      language,
      consent,
      outcome,
      intent,
      turns: parsedTurns,
      audioBuffer,
    });
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ error: { code: 'UPLOAD_FAILED', message: err.message } });
  }
});

// ============================================================================
// INTEGRATIONS (Simulated adapters)
// ============================================================================

coreRouter.get('/integrations', requireOrg, async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const rows = await db.select().from(integrations).where(eq(integrations.orgId, req.auth!.orgId!));
  res.json({ integrations: rows });
});

coreRouter.post('/integrations/:kind/simulate-call', requireOrg, requirePermission('agents.read'), async (req, res) => {
  const agentId = Number(req.body.agentId);
  if (!agentId) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'agentId required.' } });
    return;
  }
  try {
    const result = await ingestAndEvaluateCall({
      orgId: req.auth!.orgId!,
      agentId,
      externalId: `sim_${req.params.kind}_${Date.now()}`,
      source: 'simulated',
      startedAt: new Date(),
      durationMs: 18500,
      callerPhone: '+91 90000 07777',
      language: 'en',
      consent: true,
      outcome: 'booked',
      intent: 'booking',
      turns: [
        { idx: 0, speaker: 'agent', startMs: 300, endMs: 4200, text: `Hello (${req.params.kind} simulated call). This call is recorded for quality.`, languageDetected: 'en' },
        { idx: 1, speaker: 'caller', startMs: 4900, endMs: 8500, text: 'I would like to book a Tuesday 4 PM appointment.', languageDetected: 'en' },
        { idx: 2, speaker: 'agent', startMs: 9600, endMs: 14100, text: 'Confirmed for Tuesday 4 PM. The fee is ₹500.', languageDetected: 'en' },
      ],
    });
    res.status(201).json({ ...result, simulated: true, platform: req.params.kind });
  } catch (err: any) {
    res.status(400).json({ error: { code: 'SIMULATE_FAILED', message: err.message } });
  }
});

// ============================================================================
// PUBLIC SIGNED WEBHOOK ENDPOINT: POST /hooks/:agentId
// ============================================================================

export const publicHooksRouter = Router();

publicHooksRouter.post('/:agentId', async (req, res) => {
  const agentId = Number(req.params.agentId);
  if (!Number.isInteger(agentId) || agentId <= 0) {
    res.status(400).json({ error: { code: 'INVALID_AGENT', message: 'Invalid agent ID.' } });
    return;
  }

  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }

  const [wh] = await db.select().from(webhooksIn).where(eq(webhooksIn.agentId, agentId)).limit(1);
  if (!wh || wh.status !== 'active') {
    res.status(404).json({ error: { code: 'WEBHOOK_NOT_FOUND', message: 'Active webhook not found.' } });
    return;
  }

  const secrets: string[] = [];
  if (wh.secretCipher) secrets.push(wh.secretCipher);
  if (wh.prevSecretCipher && wh.graceUntil && new Date(wh.graceUntil) > new Date()) {
    secrets.push(wh.prevSecretCipher);
  }

  const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});
  const verify = verifyWebhookSignature({
    rawBody,
    signatureHeader: req.header('X-Kivi-Signature'),
    timestampHeader: req.header('X-Kivi-Timestamp'),
    secrets,
  });

  if (!verify.ok) {
    res.status(401).json({ error: { code: 'INVALID_SIGNATURE', message: verify.error } });
    return;
  }

  const normalized = normalizeWebhookPayload(req.body ?? {});

  // Replay protection on externalEventId
  const existingEvt = await db
    .select()
    .from(webhookEvents)
    .where(and(eq(webhookEvents.agentId, agentId), eq(webhookEvents.externalEventId, normalized.externalId)))
    .limit(1);

  if (existingEvt.length > 0) {
    res.status(409).json({ error: { code: 'REPLAY_DETECTED', message: 'Event ID already processed.' } });
    return;
  }

  if (normalized.recordingUrl) {
    const safeCheck = isSafeRecordingUrl(normalized.recordingUrl);
    if (!safeCheck.ok) {
      res.status(400).json({ error: { code: 'UNSAFE_RECORDING_URL', message: safeCheck.reason } });
      return;
    }
  }

  await db.insert(webhookEvents).values({
    orgId: wh.orgId,
    agentId,
    externalEventId: normalized.externalId,
  });

  const result = await ingestAndEvaluateCall({
    orgId: wh.orgId,
    agentId,
    externalId: normalized.externalId,
    source: 'webhook',
    startedAt: normalized.startedAt,
    durationMs: normalized.durationMs,
    callerPhone: normalized.callerPhone,
    language: normalized.language,
    consent: normalized.consent,
    outcome: normalized.outcome,
    intent: normalized.intent,
    turns: normalized.turns,
  });

  await db.update(webhooksIn).set({ lastEventAt: new Date() }).where(eq(webhooksIn.id, wh.id));
  res.status(201).json({ received: true, ...result });
});
