/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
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
  knowledgePacks,
  overrides,
  scenarios,
  testSuites,
  turns,
  users,
} from '../../../drizzle/schema';
import { requireOrg, requirePermission, writeAuditLog } from '../auth';
import { computeCallScore, type Severity, type Verdict } from '../../../shared/domain';
import { getAllowedAgentIds } from './core';
import { synthesizeCallWav } from '../domain/audio';

export const callsRouter = Router();

// ============================================================================
// CALLS LIST (cursor pagination + filters)
// ============================================================================

callsRouter.get('/calls', requireOrg, requirePermission('calls.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));
  const cursor = req.query.cursor ? Number(req.query.cursor) : undefined;
  const band = req.query.band ? String(req.query.band) : undefined;
  const language = req.query.language ? String(req.query.language) : undefined;
  const agentId = req.query.agentId ? Number(req.query.agentId) : undefined;
  const clientId = req.query.clientId ? Number(req.query.clientId) : undefined;
  const source = req.query.source ? String(req.query.source) : undefined;
  const search = req.query.search ? String(req.query.search).toLowerCase().trim() : undefined;

  const allowedIds = await getAllowedAgentIds(orgId, req.auth!.clientIds, clientId);
  if (allowedIds !== null && allowedIds.length === 0) {
    res.json({ calls: [], nextCursor: null, total: 0 });
    return;
  }

  const conds = [eq(calls.orgId, orgId)];
  if (allowedIds) conds.push(inArray(calls.agentId, allowedIds));
  if (agentId) {
    if (allowedIds && !allowedIds.includes(agentId)) {
      res.json({ calls: [], nextCursor: null, total: 0 });
      return;
    }
    conds.push(eq(calls.agentId, agentId));
  }
  if (band && ['good', 'needs_review', 'failing'].includes(band)) {
    conds.push(eq(calls.band, band as 'good' | 'needs_review' | 'failing'));
  }
  if (language) conds.push(eq(calls.language, language));
  if (source && ['webhook', 'upload', 'simulated', 'test'].includes(source)) {
    conds.push(eq(calls.source, source as 'webhook' | 'upload' | 'simulated' | 'test'));
  }
  if (cursor) conds.push(lt(calls.id, cursor));

  const rows = await db
    .select()
    .from(calls)
    .where(and(...conds))
    .orderBy(desc(calls.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const slice = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? slice[slice.length - 1]?.id ?? null : null;

  const agentRows = await db.select().from(agents).where(eq(agents.orgId, orgId));
  const versionRows = await db.select().from(agentVersions).where(eq(agentVersions.orgId, orgId));
  const clientRows = await db.select().from(clients).where(eq(clients.orgId, orgId));

  const agentMap = new Map(agentRows.map((a) => [a.id, a]));
  const versionMap = new Map(versionRows.map((v) => [v.id, v.label]));
  const clientMap = new Map(clientRows.map((c) => [c.id, c.name]));

  const callIds = slice.map((c) => c.id);
  const tagRows =
    callIds.length > 0
      ? await db
          .select()
          .from(failureTags)
          .where(and(eq(failureTags.orgId, orgId), inArray(failureTags.callId, callIds)))
      : [];
  const tagsByCall = new Map<number, string[]>();
  for (const t of tagRows) {
    const arr = tagsByCall.get(t.callId) ?? [];
    arr.push(t.tag);
    tagsByCall.set(t.callId, arr);
  }

  let items = slice.map((c) => {
    const ag = agentMap.get(c.agentId);
    return {
      ...c,
      agentName: ag?.name ?? 'Agent',
      platform: ag?.platform ?? 'vapi',
      clientName: ag ? clientMap.get(ag.clientId) ?? 'Client' : 'Client',
      versionLabel: c.versionId ? versionMap.get(c.versionId) ?? 'v1.0' : 'v1.0',
      failureTags: tagsByCall.get(c.id) ?? [],
      hasAudio: Boolean(c.recordingPath),
    };
  });

  if (search) {
    items = items.filter(
      (i) =>
        i.agentName.toLowerCase().includes(search) ||
        i.clientName.toLowerCase().includes(search) ||
        (i.externalId ?? '').toLowerCase().includes(search) ||
        i.failureTags.some((t) => t.includes(search)),
    );
  }

  const [{ cnt }] = await db
    .select({ cnt: sql<number>`count(*)` })
    .from(calls)
    .where(eq(calls.orgId, orgId));

  res.json({ calls: items, nextCursor, total: Number(cnt ?? items.length) });
});

// ============================================================================
// CALL DETAIL (Replay)
// ============================================================================

callsRouter.get('/calls/:id', requireOrg, requirePermission('calls.read'), async (req, res) => {
  const callId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [call] = await db
    .select()
    .from(calls)
    .where(and(eq(calls.id, callId), eq(calls.orgId, orgId)))
    .limit(1);

  if (!call) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Call not found.' } });
    return;
  }

  const [agent] = await db.select().from(agents).where(eq(agents.id, call.agentId)).limit(1);
  if (req.auth!.clientIds && agent && !req.auth!.clientIds.includes(agent.clientId)) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Call not found.' } });
    return;
  }

  const [client] = agent ? await db.select().from(clients).where(eq(clients.id, agent.clientId)).limit(1) : [null];
  const [version] = call.versionId
    ? await db.select().from(agentVersions).where(eq(agentVersions.id, call.versionId)).limit(1)
    : [null];
  const [kp] = await db
    .select()
    .from(knowledgePacks)
    .where(and(eq(knowledgePacks.agentId, call.agentId), eq(knowledgePacks.orgId, orgId)))
    .orderBy(desc(knowledgePacks.updatedAt))
    .limit(1);

  const turnRows = await db
    .select()
    .from(turns)
    .where(and(eq(turns.callId, callId), eq(turns.orgId, orgId)))
    .orderBy(turns.idx);

  const evalRows = await db
    .select()
    .from(evaluations)
    .where(and(eq(evaluations.callId, callId), eq(evaluations.orgId, orgId)));

  const evalIds = evalRows.map((e) => e.id);
  const ovRows =
    evalIds.length > 0
      ? await db
          .select()
          .from(overrides)
          .where(and(eq(overrides.orgId, orgId), inArray(overrides.evaluationId, evalIds)))
          .orderBy(desc(overrides.createdAt))
      : [];

  const reviewerIds = [...new Set(ovRows.map((o) => o.reviewerId))];
  const reviewerRows =
    reviewerIds.length > 0 ? await db.select().from(users).where(inArray(users.id, reviewerIds)) : [];
  const reviewerMap = new Map(reviewerRows.map((u) => [u.id, u.name]));

  const ovByEval = new Map<number, typeof ovRows[number] & { reviewerName: string }>();
  for (const o of ovRows) {
    if (!ovByEval.has(o.evaluationId)) {
      ovByEval.set(o.evaluationId, { ...o, reviewerName: reviewerMap.get(o.reviewerId) ?? 'Reviewer' });
    }
  }

  const bookingRows = await db
    .select()
    .from(bookingsClaimed)
    .where(and(eq(bookingsClaimed.callId, callId), eq(bookingsClaimed.orgId, orgId)));

  const canListenAudio =
    req.auth!.role !== 'developer' &&
    (req.auth!.role !== 'client_viewer' || Boolean(client?.allowClientAudio));

  res.json({
    call: {
      ...call,
      agentName: agent?.name ?? 'Agent',
      platform: agent?.platform ?? 'vapi',
      clientName: client?.name ?? 'Client',
      versionLabel: version?.label ?? 'v1.0',
      canListenAudio,
      audioUrl: canListenAudio ? `/api/v1/calls/${call.id}/audio` : null,
    },
    turns: turnRows,
    evaluations: evalRows.map((e) => ({
      ...e,
      override: ovByEval.get(e.id) ?? null,
    })),
    bookings: bookingRows,
    knowledgePack: kp ?? null,
  });
});

// ============================================================================
// CALL AUDIO STREAM (RBAC + Audit Log)
// ============================================================================

callsRouter.get('/calls/:id/audio', requireOrg, requirePermission('audio.listen'), async (req, res) => {
  const callId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [call] = await db
    .select()
    .from(calls)
    .where(and(eq(calls.id, callId), eq(calls.orgId, orgId)))
    .limit(1);

  if (!call) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Call not found.' } });
    return;
  }
  const [agent] = await db.select().from(agents).where(eq(agents.id, call.agentId)).limit(1);
  if (req.auth!.clientIds && agent && !req.auth!.clientIds.includes(agent.clientId)) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Call not found.' } });
    return;
  }

  await writeAuditLog({
    orgId,
    userId: req.auth!.userId,
    action: 'audio.playback',
    entityType: 'call',
    entityId: callId,
    ipAddress: req.ip,
  });

  if (call.recordingPath?.startsWith('local:audio/')) {
    const fname = call.recordingPath.replace('local:audio/', '');
    const fullPath = path.resolve(process.cwd(), 'data', 'audio', path.basename(fname));
    if (fs.existsSync(fullPath)) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(fullPath).pipe(res);
      return;
    }
  }

  // Synthesize on-demand from stored turns if file not present on disk
  const turnRows = await db
    .select()
    .from(turns)
    .where(and(eq(turns.callId, callId), eq(turns.orgId, orgId)))
    .orderBy(turns.idx);

  const wav = synthesizeCallWav(
    turnRows.map((t) => ({
      idx: t.idx,
      speaker: t.speaker,
      startMs: t.startMs,
      endMs: t.endMs,
      text: t.textRedacted,
    })),
    call.durationMs,
  );
  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Cache-Control', 'no-store');
  res.send(wav);
});

// ============================================================================
// CALL DELETE (Privacy on-request deletion)
// ============================================================================

callsRouter.delete('/calls/:id', requireOrg, requirePermission('agents.write'), async (req, res) => {
  const callId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [call] = await db
    .select()
    .from(calls)
    .where(and(eq(calls.id, callId), eq(calls.orgId, orgId)))
    .limit(1);
  if (!call) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Call not found.' } });
    return;
  }

  if (call.recordingPath?.startsWith('local:audio/')) {
    const fullPath = path.resolve(process.cwd(), 'data', 'audio', path.basename(call.recordingPath.replace('local:audio/', '')));
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  }

  const evRows = await db.select({ id: evaluations.id }).from(evaluations).where(eq(evaluations.callId, callId));
  if (evRows.length > 0) {
    await db.delete(overrides).where(inArray(overrides.evaluationId, evRows.map((e) => e.id)));
  }
  await db.delete(evaluations).where(eq(evaluations.callId, callId));
  await db.delete(failureTags).where(eq(failureTags.callId, callId));
  await db.delete(bookingsClaimed).where(eq(bookingsClaimed.callId, callId));
  await db.delete(turns).where(eq(turns.callId, callId));
  await db.delete(calls).where(eq(calls.id, callId));

  await writeAuditLog({ orgId, userId: req.auth!.userId, action: 'call.deleted', entityType: 'call', entityId: callId });
  res.json({ deleted: true });
});

// ============================================================================
// EVALUATION OVERRIDE (Recomputes call score + critical cap 40)
// ============================================================================

callsRouter.post('/evaluations/:id/override', requireOrg, requirePermission('calls.label'), async (req, res) => {
  const evalId = Number(req.params.id);
  const parsed = z
    .object({
      verdict: z.enum(['pass', 'warn', 'fail', 'not_applicable']),
      note: z.string().max(500).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid verdict required.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [ev] = await db
    .select()
    .from(evaluations)
    .where(and(eq(evaluations.id, evalId), eq(evaluations.orgId, orgId)))
    .limit(1);
  if (!ev) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Evaluation not found.' } });
    return;
  }

  await db.insert(overrides).values({
    orgId,
    evaluationId: evalId,
    reviewerId: req.auth!.userId,
    verdict: parsed.data.verdict,
    note: parsed.data.note ?? '',
  });

  // Recompute call score across all evaluations + latest overrides
  const allEvals = await db
    .select()
    .from(evaluations)
    .where(and(eq(evaluations.callId, ev.callId), eq(evaluations.orgId, orgId)));
  const allOvs = await db
    .select()
    .from(overrides)
    .where(and(eq(overrides.orgId, orgId), inArray(overrides.evaluationId, allEvals.map((e) => e.id))))
    .orderBy(desc(overrides.createdAt));

  const latestOv = new Map<number, Verdict>();
  for (const o of allOvs) {
    if (!latestOv.has(o.evaluationId)) latestOv.set(o.evaluationId, o.verdict);
  }

  const computed = computeCallScore(
    allEvals.map((e) => ({
      evaluatorKey: e.evaluatorKey,
      verdict: e.verdict as Verdict,
      severity: e.severity as Severity,
      overrideVerdict: latestOv.get(e.id) ?? null,
    })),
  );

  await db
    .update(calls)
    .set({ score: computed.score, band: computed.band, needsReview: false })
    .where(eq(calls.id, ev.callId));

  await writeAuditLog({
    orgId,
    userId: req.auth!.userId,
    action: 'evaluation.overridden',
    entityType: 'evaluation',
    entityId: evalId,
    metadata: { callId: ev.callId, verdict: parsed.data.verdict, newScore: computed.score },
  });

  res.json({ ok: true, score: computed.score, band: computed.band });
});

// ============================================================================
// REVIEW QUEUE
// ============================================================================

callsRouter.get('/review-queue', requireOrg, requirePermission('calls.label'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const queueCalls = await db
    .select()
    .from(calls)
    .where(and(eq(calls.orgId, orgId), eq(calls.needsReview, true)))
    .orderBy(desc(calls.id))
    .limit(40);

  const agentRows = await db.select().from(agents).where(eq(agents.orgId, orgId));
  const agentMap = new Map(agentRows.map((a) => [a.id, a.name]));

  const items = [];
  for (const c of queueCalls) {
    const evs = await db
      .select()
      .from(evaluations)
      .where(and(eq(evaluations.callId, c.id), eq(evaluations.orgId, orgId)));
    const flagged = evs.filter((e) => e.verdict !== 'pass');
    items.push({
      ...c,
      agentName: agentMap.get(c.agentId) ?? 'Agent',
      flaggedEvaluations: flagged,
    });
  }

  res.json({ items });
});

// ============================================================================
// FAILURE CLUSTERS
// ============================================================================

callsRouter.get('/clusters', requireOrg, requirePermission('calls.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const allowedIds = await getAllowedAgentIds(orgId, req.auth!.clientIds);
  const conds = [eq(clusters.orgId, orgId)];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) {
      res.json({ clusters: [] });
      return;
    }
    conds.push(inArray(clusters.agentId, allowedIds));
  }

  const rows = await db.select().from(clusters).where(and(...conds)).orderBy(desc(clusters.count));
  const agentRows = await db.select().from(agents).where(eq(agents.orgId, orgId));
  const versionRows = await db.select().from(agentVersions).where(eq(agentVersions.orgId, orgId));
  const agentMap = new Map(agentRows.map((a) => [a.id, a.name]));
  const versionMap = new Map(versionRows.map((v) => [v.id, v.label]));

  res.json({
    clusters: rows.map((c) => ({
      ...c,
      agentName: agentMap.get(c.agentId) ?? 'Agent',
      versionLabel: c.versionId ? versionMap.get(c.versionId) ?? 'v1.0' : 'v1.0',
    })),
  });
});

callsRouter.get('/clusters/:id', requireOrg, requirePermission('calls.read'), async (req, res) => {
  const clusterId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [cluster] = await db
    .select()
    .from(clusters)
    .where(and(eq(clusters.id, clusterId), eq(clusters.orgId, orgId)))
    .limit(1);

  if (!cluster) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Cluster not found.' } });
    return;
  }

  const tagRows = await db
    .select()
    .from(failureTags)
    .where(and(eq(failureTags.clusterId, clusterId), eq(failureTags.orgId, orgId)))
    .limit(50);

  const callIds = tagRows.map((t) => t.callId);
  const callRows =
    callIds.length > 0
      ? await db
          .select()
          .from(calls)
          .where(and(eq(calls.orgId, orgId), inArray(calls.id, callIds)))
          .orderBy(desc(calls.startedAt))
      : [];

  res.json({ cluster, calls: callRows });
});

callsRouter.post('/clusters/:id/create-scenario', requireOrg, requirePermission('tests.write'), async (req, res) => {
  const clusterId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [cluster] = await db
    .select()
    .from(clusters)
    .where(and(eq(clusters.id, clusterId), eq(clusters.orgId, orgId)))
    .limit(1);
  if (!cluster) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Cluster not found.' } });
    return;
  }

  let [suite] = await db
    .select()
    .from(testSuites)
    .where(and(eq(testSuites.agentId, cluster.agentId), eq(testSuites.orgId, orgId)))
    .limit(1);

  if (!suite) {
    const [sRes] = await db.insert(testSuites).values({
      orgId,
      agentId: cluster.agentId,
      name: 'Regression Guard Suite',
      description: 'Auto-created from failure clusters',
    });
    const [created] = await db.select().from(testSuites).where(eq(testSuites.id, Number(sRes.insertId))).limit(1);
    suite = created;
  }

  const [scRes] = await db.insert(scenarios).values({
    orgId,
    suiteId: suite.id,
    title: `Regression guard: ${cluster.title.slice(0, 120)}`,
    personaJson: { name: 'Cluster Repro Caller', language: 'en', accent: 'Indian English', temperament: 'Direct' },
    goal: `Verify ${cluster.tag.replace(/_/g, ' ')} does not recur (${cluster.title})`,
    mode: 'scripted',
    turnsJson: [
      { speaker: 'caller', text: `Testing scenario derived from cluster: ${cluster.title}` },
    ],
    expectationsJson: { bookingMustBeValid: true, disclosureRequired: true, maxLatencyP95Ms: 2000 },
    critical: true,
  });

  res.status(201).json({ scenarioId: Number(scRes.insertId), suiteId: suite.id });
});
