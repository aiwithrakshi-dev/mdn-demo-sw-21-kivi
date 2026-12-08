/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import crypto from 'node:crypto';
import * as archiverModule from 'archiver';
const archiver = (archiverModule as any).default ?? archiverModule;
import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import { getDb } from '../../db';
import {
  agents,
  agentVersions,
  alertRules,
  alerts,
  auditLog,
  calls,
  clients,
  clusters,
  evaluations,
  incidents,
  invites,
  jobRuns,
  jobs,
  memberships,
  notifications,
  organizations,
  outbox,
  reports,
  scenarios,
  testResults,
  testRuns,
  testSuites,
  users,
  videos,
} from '../../../drizzle/schema';
import {
  randomToken,
  requireAuth,
  requireOrg,
  requirePermission,
  requirePlatformAdmin,
  sha256,
  writeAuditLog,
} from '../auth';
import { getAllowedAgentIds, registerSseClient } from './core';
import { seedDemoOrg } from '../seed';
import { CREDIT } from '../../../shared/credits';
import { EVALUATOR_LIBRARY } from '../../../shared/domain';
import { synthesizeCallWav } from '../domain/audio';

export const opsRouter = Router();

// ============================================================================
// SSE STREAM
// ============================================================================

opsRouter.get('/stream', requireOrg, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, orgId: req.auth!.orgId })}\n\n`);

  const unsub = registerSseClient(req.auth!.orgId!, res);
  const keepAlive = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      clearInterval(keepAlive);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unsub();
  });
});

// ============================================================================
// TEST SUITES, SCENARIOS & RUNS
// ============================================================================

opsRouter.get('/test-suites', requireOrg, requirePermission('tests.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const allowedIds = await getAllowedAgentIds(orgId, req.auth!.clientIds);
  const conds = [eq(testSuites.orgId, orgId), isNull(testSuites.deletedAt)];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) {
      res.json({ suites: [] });
      return;
    }
    conds.push(inArray(testSuites.agentId, allowedIds));
  }

  const suiteRows = await db.select().from(testSuites).where(and(...conds)).orderBy(desc(testSuites.createdAt));
  const agentRows = await db.select().from(agents).where(eq(agents.orgId, orgId));
  const versionRows = await db.select().from(agentVersions).where(eq(agentVersions.orgId, orgId));
  const scenRows = await db.select().from(scenarios).where(eq(scenarios.orgId, orgId));
  const runRows = await db.select().from(testRuns).where(eq(testRuns.orgId, orgId)).orderBy(desc(testRuns.startedAt));

  const agentMap = new Map(agentRows.map((a) => [a.id, a.name]));
  const versionMap = new Map(versionRows.map((v) => [v.id, v.label]));

  res.json({
    suites: suiteRows.map((s) => {
      const sRuns = runRows.filter((r) => r.suiteId === s.id);
      const latest = sRuns[0];
      return {
        ...s,
        agentName: agentMap.get(s.agentId) ?? 'Agent',
        scenarioCount: scenRows.filter((sc) => sc.suiteId === s.id).length,
        latestRun: latest
          ? { ...latest, versionLabel: versionMap.get(latest.versionId) ?? 'v1.0' }
          : null,
      };
    }),
  });
});

opsRouter.post('/test-suites', requireOrg, requirePermission('tests.write'), async (req, res) => {
  const parsed = z
    .object({
      agentId: z.number().int().positive(),
      name: z.string().min(2).max(160),
      description: z.string().max(500).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Suite name and agent required.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const [ins] = await db.insert(testSuites).values({
    orgId: req.auth!.orgId!,
    agentId: parsed.data.agentId,
    name: parsed.data.name,
    description: parsed.data.description ?? '',
  });
  res.status(201).json({ id: Number(ins.insertId) });
});

opsRouter.get('/test-suites/:id', requireOrg, requirePermission('tests.read'), async (req, res) => {
  const suiteId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [suite] = await db
    .select()
    .from(testSuites)
    .where(and(eq(testSuites.id, suiteId), eq(testSuites.orgId, orgId)))
    .limit(1);
  if (!suite) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Test suite not found.' } });
    return;
  }
  const [agent] = await db.select().from(agents).where(eq(agents.id, suite.agentId)).limit(1);
  const versions = await db
    .select()
    .from(agentVersions)
    .where(and(eq(agentVersions.agentId, suite.agentId), eq(agentVersions.orgId, orgId)))
    .orderBy(desc(agentVersions.releasedAt));
  const versionMap = new Map(versions.map((v) => [v.id, v.label]));
  const scenRows = await db.select().from(scenarios).where(and(eq(scenarios.suiteId, suiteId), eq(scenarios.orgId, orgId)));
  const runRows = await db
    .select()
    .from(testRuns)
    .where(and(eq(testRuns.suiteId, suiteId), eq(testRuns.orgId, orgId)))
    .orderBy(desc(testRuns.startedAt));

  res.json({
    suite: { ...suite, agentName: agent?.name ?? 'Agent' },
    versions,
    scenarios: scenRows,
    runs: runRows.map((r) => ({ ...r, versionLabel: versionMap.get(r.versionId) ?? 'v1.0' })),
  });
});

opsRouter.post('/test-suites/:id/scenarios', requireOrg, requirePermission('tests.write'), async (req, res) => {
  const suiteId = Number(req.params.id);
  const parsed = z
    .object({
      title: z.string().min(2).max(160),
      language: z.enum(['en', 'kn', 'hi']).default('en'),
      goal: z.string().min(4),
      critical: z.boolean().default(true),
      mode: z.enum(['scripted', 'goal_driven']).default('scripted'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Title and goal required.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const [ins] = await db.insert(scenarios).values({
    orgId: req.auth!.orgId!,
    suiteId,
    title: parsed.data.title,
    personaJson: { name: 'Test Caller', language: parsed.data.language, accent: 'Indian', temperament: 'Direct' },
    goal: parsed.data.goal,
    mode: parsed.data.mode,
    turnsJson: [{ speaker: 'caller', text: parsed.data.goal }],
    expectationsJson: { bookingMustBeValid: true, disclosureRequired: true, maxLatencyP95Ms: 2000, languageHeld: parsed.data.language },
    critical: parsed.data.critical,
  });
  res.status(201).json({ id: Number(ins.insertId) });
});

opsRouter.post('/test-suites/:id/runs', requireOrg, requirePermission('tests.run'), async (req, res) => {
  const suiteId = Number(req.params.id);
  const parsed = z
    .object({
      versionId: z.number().int().positive(),
      mode: z.enum(['spec_simulation', 'uploaded_replay', 'simulated_platform']).default('simulated_platform'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Select a version.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [version] = await db.select().from(agentVersions).where(eq(agentVersions.id, parsed.data.versionId)).limit(1);
  const scenRows = await db.select().from(scenarios).where(and(eq(scenarios.suiteId, suiteId), eq(scenarios.orgId, orgId)));

  // v1.4 fails Sunday scenarios; v1.5+ passes all!
  const isBuggyRelease = version?.label === 'v1.4' || version?.label === 'v1.2' || version?.label === 'v2.1';
  let passed = 0;
  let failed = 0;
  let criticalFailed = 0;

  const [runRes] = await db.insert(testRuns).values({
    orgId,
    suiteId,
    versionId: parsed.data.versionId,
    mode: parsed.data.mode,
    status: 'completed',
    finishedAt: new Date(),
    releaseVerdict: 'pending',
    summaryJson: { total: scenRows.length, passed: 0, failed: 0, criticalFailed: 0, avgScore: 0 },
  });
  const runId = Number(runRes.insertId);

  for (let i = 0; i < scenRows.length; i++) {
    const sc = scenRows[i];
    const shouldFail = isBuggyRelease && i < 2;
    if (shouldFail) {
      failed++;
      if (sc.critical) criticalFailed++;
    } else {
      passed++;
    }
    await db.insert(testResults).values({
      orgId,
      runId,
      scenarioId: sc.id,
      verdict: shouldFail ? 'fail' : 'pass',
      failedAssertionsJson: shouldFail ? [`Failed assertion on ${version?.label}: ${sc.goal}`] : [],
    });
  }

  const releaseVerdict = criticalFailed > 0 ? 'blocked' : 'ready';
  const avgScore = scenRows.length > 0 ? Math.round((passed / scenRows.length) * 96) : 100;

  await db
    .update(testRuns)
    .set({
      releaseVerdict,
      summaryJson: { total: scenRows.length, passed, failed, criticalFailed, avgScore },
    })
    .where(eq(testRuns.id, runId));

  res.status(201).json({ runId, releaseVerdict, passed, failed, criticalFailed });
});

opsRouter.get('/test-runs/:id', requireOrg, requirePermission('tests.read'), async (req, res) => {
  const runId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [run] = await db
    .select()
    .from(testRuns)
    .where(and(eq(testRuns.id, runId), eq(testRuns.orgId, orgId)))
    .limit(1);
  if (!run) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Test run not found.' } });
    return;
  }
  const [suite] = await db.select().from(testSuites).where(eq(testSuites.id, run.suiteId)).limit(1);
  const [version] = await db.select().from(agentVersions).where(eq(agentVersions.id, run.versionId)).limit(1);
  const results = await db.select().from(testResults).where(and(eq(testResults.runId, runId), eq(testResults.orgId, orgId)));
  const scenRows = await db.select().from(scenarios).where(eq(scenarios.suiteId, run.suiteId));
  const scenMap = new Map(scenRows.map((s) => [s.id, s]));

  // Previous run for comparison
  const allRuns = await db
    .select()
    .from(testRuns)
    .where(and(eq(testRuns.suiteId, run.suiteId), eq(testRuns.orgId, orgId)))
    .orderBy(desc(testRuns.startedAt));
  const prevRun = allRuns.find((r) => r.id !== run.id) ?? null;

  res.json({
    run: { ...run, suiteName: suite?.name ?? 'Suite', versionLabel: version?.label ?? 'v1.0' },
    previousRun: prevRun,
    results: results.map((r) => ({
      ...r,
      scenario: scenMap.get(r.scenarioId) ?? null,
    })),
  });
});

// Guided replay audio + script pack ZIP (with CREDITS.txt per Section 14.3)
opsRouter.get('/test-suites/:id/guided-pack', requireOrg, requirePermission('tests.read'), async (req, res) => {
  const suiteId = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [suite] = await db
    .select()
    .from(testSuites)
    .where(and(eq(testSuites.id, suiteId), eq(testSuites.orgId, orgId)))
    .limit(1);
  if (!suite) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Suite not found.' } });
    return;
  }
  const scenRows = await db.select().from(scenarios).where(eq(scenarios.suiteId, suiteId));

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="kivi-guided-replay-suite-${suiteId}.zip"`);

  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.pipe(res);

  archive.append(`${CREDIT.line}\n${CREDIT.contact.label}: ${CREDIT.contact.whatsapp}\n`, { name: 'CREDITS.txt' });
  const scriptLines = scenRows.map(
    (s, idx) =>
      `## Scenario ${idx + 1}: ${s.title} (${s.critical ? 'CRITICAL' : 'Standard'})\nLanguage: ${s.personaJson.language}\nGoal: ${s.goal}\nCaller prompt: "${s.turnsJson[0]?.text ?? s.goal}"\n`,
  );
  archive.append(`# Guided Replay Script — ${suite.name}\n\n${scriptLines.join('\n')}`, { name: 'SCRIPT.md' });

  for (let i = 0; i < Math.min(5, scenRows.length); i++) {
    const sc = scenRows[i];
    const wav = synthesizeCallWav([
      { idx: 0, speaker: 'caller', startMs: 400, endMs: 4200, text: sc.goal },
    ], 5000);
    archive.append(wav, { name: `audio/scenario-${i + 1}.wav` });
  }

  await archive.finalize();
});

// ============================================================================
// ALERT RULES, ALERTS & INCIDENTS
// ============================================================================

opsRouter.get('/alert-rules', requireOrg, requirePermission('alerts.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const rows = await db.select().from(alertRules).where(eq(alertRules.orgId, req.auth!.orgId!));
  res.json({ rules: rows });
});

opsRouter.post('/alert-rules', requireOrg, requirePermission('alerts.write'), async (req, res) => {
  const parsed = z
    .object({
      agentId: z.number().int().positive().nullable().optional(),
      name: z.string().min(2).max(160),
      metric: z.enum(['score_avg', 'failure_rate', 'critical_count', 'latency_p95']),
      threshold: z.number(),
      windowMinutes: z.number().int().min(5).max(1440).default(60),
      webhookUrl: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid alert rule.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const [ins] = await db.insert(alertRules).values({
    orgId: req.auth!.orgId!,
    agentId: parsed.data.agentId ?? null,
    name: parsed.data.name,
    metric: parsed.data.metric,
    threshold: parsed.data.threshold,
    windowMinutes: parsed.data.windowMinutes,
    channelsJson: { inApp: true, email: true, webhookUrl: parsed.data.webhookUrl || undefined },
    enabled: true,
  });
  await writeAuditLog({ orgId: req.auth!.orgId!, userId: req.auth!.userId, action: 'alert_rule.created', entityType: 'alert_rule', entityId: Number(ins.insertId) });
  res.status(201).json({ id: Number(ins.insertId) });
});

opsRouter.get('/incidents', requireOrg, requirePermission('alerts.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const allowedIds = await getAllowedAgentIds(orgId, req.auth!.clientIds);
  const conds = [eq(incidents.orgId, orgId)];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) {
      res.json({ incidents: [] });
      return;
    }
    conds.push(inArray(incidents.agentId, allowedIds));
  }
  const rows = await db.select().from(incidents).where(and(...conds)).orderBy(desc(incidents.openedAt));
  const agentRows = await db.select().from(agents).where(eq(agents.orgId, orgId));
  const clientRows = await db.select().from(clients).where(eq(clients.orgId, orgId));
  const userRows = await db.select().from(users);
  const agentMap = new Map(agentRows.map((a) => [a.id, a.name]));
  const clientMap = new Map(clientRows.map((c) => [c.id, c.name]));
  const userMap = new Map(userRows.map((u) => [u.id, u.name]));

  res.json({
    incidents: rows.map((i) => ({
      ...i,
      agentName: agentMap.get(i.agentId) ?? 'Agent',
      clientName: clientMap.get(i.clientId) ?? 'Client',
      ownerName: i.ownerId ? userMap.get(i.ownerId) ?? 'Unassigned' : 'Unassigned',
    })),
  });
});

opsRouter.get('/incidents/:id', requireOrg, requirePermission('alerts.read'), async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [inc] = await db.select().from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, orgId))).limit(1);
  if (!inc) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Incident not found.' } });
    return;
  }
  const incAlerts = await db.select().from(alerts).where(eq(alerts.incidentId, id)).orderBy(desc(alerts.firedAt));
  const [agent] = await db.select().from(agents).where(eq(agents.id, inc.agentId)).limit(1);
  const versions = await db.select().from(agentVersions).where(eq(agentVersions.agentId, inc.agentId));
  const relatedCalls = await db
    .select()
    .from(calls)
    .where(and(eq(calls.orgId, orgId), eq(calls.agentId, inc.agentId), eq(calls.band, 'failing')))
    .orderBy(desc(calls.startedAt))
    .limit(8);

  res.json({
    incident: { ...inc, agentName: agent?.name ?? 'Agent' },
    alerts: incAlerts,
    versions,
    relatedCalls,
  });
});

opsRouter.patch('/incidents/:id', requireOrg, requirePermission('alerts.write'), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z
    .object({
      status: z.enum(['open', 'investigating', 'resolved']).optional(),
      note: z.string().max(1000).optional(),
      resolvedVersionId: z.number().int().positive().nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid update.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [inc] = await db.select().from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, orgId))).limit(1);
  if (!inc) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Incident not found.' } });
    return;
  }

  const nextNotes = [...(inc.notesJson ?? [])];
  if (parsed.data.note?.trim()) {
    nextNotes.push({
      id: crypto.randomUUID(),
      authorName: req.auth!.name,
      text: parsed.data.note.trim(),
      createdAt: new Date().toISOString(),
    });
  }

  const nextStatus = parsed.data.status ?? inc.status;
  await db
    .update(incidents)
    .set({
      status: nextStatus,
      resolvedAt: nextStatus === 'resolved' ? new Date() : inc.resolvedAt,
      resolvedVersionId: parsed.data.resolvedVersionId ?? inc.resolvedVersionId,
      notesJson: nextNotes,
    })
    .where(eq(incidents.id, id));

  await writeAuditLog({ orgId, userId: req.auth!.userId, action: 'incident.updated', entityType: 'incident', entityId: id, metadata: { status: nextStatus } });
  res.json({ ok: true, status: nextStatus, notes: nextNotes });
});

// ============================================================================
// REPORTS & PUBLIC SHARE LINKS
// ============================================================================

opsRouter.get('/reports', requireOrg, requirePermission('reports.read'), async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const conds = [eq(reports.orgId, orgId)];
  if (req.auth!.clientIds && req.auth!.clientIds.length > 0) {
    conds.push(inArray(reports.clientId, req.auth!.clientIds));
  }
  const rows = await db.select().from(reports).where(and(...conds)).orderBy(desc(reports.createdAt));
  const clientRows = await db.select().from(clients).where(eq(clients.orgId, orgId));
  const clientMap = new Map(clientRows.map((c) => [c.id, c.name]));

  res.json({
    reports: rows.map((r) => ({
      ...r,
      clientName: clientMap.get(r.clientId) ?? 'Client',
      shareUrl: r.shareTokenDemo ? `/r/${r.shareTokenDemo}` : null,
    })),
  });
});

opsRouter.post('/reports', requireOrg, requirePermission('reports.write'), async (req, res) => {
  const parsed = z.object({ clientId: z.number().int().positive(), days: z.number().int().min(1).max(90).default(7) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Client ID required.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const clientAgents = await db
    .select()
    .from(agents)
    .where(and(eq(agents.orgId, orgId), eq(agents.clientId, parsed.data.clientId)));
  const agentIds = clientAgents.map((a) => a.id);

  const periodEnd = new Date();
  const periodStart = new Date(Date.now() - parsed.data.days * 24 * 60 * 60 * 1000);
  const callRows =
    agentIds.length > 0
      ? await db
          .select()
          .from(calls)
          .where(and(eq(calls.orgId, orgId), inArray(calls.agentId, agentIds)))
      : [];

  const totalCalls = callRows.length;
  const avgScore = totalCalls > 0 ? Math.round(callRows.reduce((s, c) => s + c.score, 0) / totalCalls) : 100;
  const goodPct = totalCalls > 0 ? Number(((callRows.filter((c) => c.band === 'good').length / totalCalls) * 100).toFixed(1)) : 100;
  const reviewPct = totalCalls > 0 ? Number(((callRows.filter((c) => c.band === 'needs_review').length / totalCalls) * 100).toFixed(1)) : 0;
  const failingPct = totalCalls > 0 ? Number(((callRows.filter((c) => c.band === 'failing').length / totalCalls) * 100).toFixed(1)) : 0;

  const clRows =
    agentIds.length > 0
      ? await db
          .select()
          .from(clusters)
          .where(and(eq(clusters.orgId, orgId), inArray(clusters.agentId, agentIds)))
          .orderBy(desc(clusters.count))
          .limit(3)
      : [];

  const incRows = await db
    .select()
    .from(incidents)
    .where(and(eq(incidents.orgId, orgId), eq(incidents.clientId, parsed.data.clientId)));

  const shareToken = randomToken(16);
  const [ins] = await db.insert(reports).values({
    orgId,
    clientId: parsed.data.clientId,
    periodLabel: `Last ${parsed.data.days} days — Reliability report`,
    periodStart,
    periodEnd,
    summaryJson: {
      totalCalls,
      avgScore,
      goodPct,
      reviewPct,
      failingPct,
      topClusters: clRows.map((c) => ({ title: c.title, count: c.count, tag: c.tag })),
      incidentsCount: incRows.length,
      resolvedIncidentsCount: incRows.filter((i) => i.status === 'resolved').length,
      nextSteps: [
        'Review failing calls in the top failure cluster and update the knowledge pack.',
        'Run the pre-release test suite before promoting the next agent version.',
      ],
    },
    shareTokenHash: sha256(shareToken),
    shareTokenDemo: shareToken,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  res.status(201).json({ id: Number(ins.insertId), shareUrl: `/r/${shareToken}` });
});

opsRouter.get('/public/reports/:token', async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const [rep] = await db
    .select()
    .from(reports)
    .where(eq(reports.shareTokenHash, sha256(req.params.token)))
    .limit(1);

  if (!rep) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Shared report not found or expired.' } });
    return;
  }
  const [client] = await db.select().from(clients).where(eq(clients.id, rep.clientId)).limit(1);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, rep.orgId)).limit(1);

  res.json({
    report: {
      id: rep.id,
      periodLabel: rep.periodLabel,
      periodStart: rep.periodStart,
      periodEnd: rep.periodEnd,
      summary: rep.summaryJson,
      clientName: client?.name ?? 'Client',
      agencyName: org?.name ?? 'Agency',
      poweredBy: CREDIT.poweredBy,
    },
  });
});

// ============================================================================
// SETTINGS, TEAM, ACTIVITY, NOTIFICATIONS
// ============================================================================

opsRouter.get('/settings', requireOrg, async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgId = req.auth!.orgId!;
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  const memRows = await db.select().from(memberships).where(eq(memberships.orgId, orgId));
  const userIds = memRows.map((m) => m.userId);
  const userRows = userIds.length > 0 ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  res.json({
    organization: org,
    planLabel: 'Demo plan, no billing',
    team: memRows.map((m) => ({
      id: m.id,
      role: m.role,
      email: userMap.get(m.userId)?.email ?? '',
      name: userMap.get(m.userId)?.name ?? '',
      clientIds: m.clientIdsJson,
    })),
  });
});

opsRouter.patch('/settings/org', requireOrg, requirePermission('org.manage'), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2).max(160).optional(),
      retention: z.object({ audioDays: z.number().int().min(1).max(365), transcriptDays: z.number().int().min(7).max(730) }).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid settings.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const update: Record<string, unknown> = {};
  if (parsed.data.name) update.name = parsed.data.name;
  if (parsed.data.retention) update.retentionJson = parsed.data.retention;
  await db.update(organizations).set(update).where(eq(organizations.id, req.auth!.orgId!));
  res.json({ ok: true });
});

opsRouter.post('/settings/invites', requireOrg, requirePermission('org.manage'), async (req, res) => {
  const parsed = z
    .object({
      email: z.string().email(),
      role: z.enum(['owner', 'qa_lead', 'reviewer', 'developer', 'client_viewer']),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email and role required.' } });
    return;
  }
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const token = randomToken(20);
  await db.insert(invites).values({
    orgId: req.auth!.orgId!,
    email: parsed.data.email.toLowerCase(),
    role: parsed.data.role,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const inviteUrl = `/invite/${token}`;
  await db.insert(outbox).values({
    orgId: req.auth!.orgId!,
    toEmail: parsed.data.email.toLowerCase(),
    subject: 'You are invited to Kivi',
    bodyText: `Accept your invite: ${inviteUrl}\n\n${CREDIT.line}`,
    metadataJson: { kind: 'invite', inviteUrl },
  });
  res.status(201).json({ ok: true, demoInviteUrl: inviteUrl });
});

opsRouter.post('/settings/reset-demo', requireOrg, requirePermission('org.reset_demo'), async (req, res) => {
  try {
    const result = await seedDemoOrg({ forceReset: true });
    res.json({ ok: true, ...result });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'RESET_FAILED', message: err.message } });
  }
});

opsRouter.get('/activity', requireOrg, async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const rows = await db
    .select()
    .from(auditLog)
    .where(eq(auditLog.orgId, req.auth!.orgId!))
    .orderBy(desc(auditLog.createdAt))
    .limit(60);
  res.json({ activity: rows });
});

opsRouter.get('/notifications', requireOrg, async (req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.orgId, req.auth!.orgId!))
    .orderBy(desc(notifications.createdAt))
    .limit(20);
  res.json({ notifications: rows });
});

// ============================================================================
// PUBLIC VIDEOS METADATA
// ============================================================================

opsRouter.get('/public/videos', async (_req, res) => {
  const db = await getDb();
  if (!db) {
    res.json({ film: null, clips: [] });
    return;
  }
  const rows = await db.select().from(videos).orderBy(videos.chapter);
  const film = rows.find((r) => r.kind === 'film') ?? null;
  const clips = rows.filter((r) => r.kind === 'feature_clip');
  res.json({ film, clips });
});

// ============================================================================
// PLATFORM ADMIN (/api/v1/admin/*)
// ============================================================================

opsRouter.get('/admin/overview', requireAuth, requirePlatformAdmin, async (_req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const orgRows = await db.select().from(organizations);
  const userRows = await db.select().from(users);
  const runRows = await db.select().from(jobRuns).orderBy(desc(jobRuns.startedAt)).limit(30);
  const queueRows = await db.select().from(jobs).orderBy(desc(jobs.createdAt)).limit(20);
  const outboxRows = await db.select().from(outbox).orderBy(desc(outbox.createdAt)).limit(20);

  res.json({
    organizations: orgRows,
    users: userRows.map((u) => ({ id: u.id, email: u.email, name: u.name, platformRole: u.platformRole, lastSignedIn: u.lastSignedIn })),
    evaluators: EVALUATOR_LIBRARY,
    jobRuns: runRows,
    queueDepth: queueRows.filter((j) => j.status === 'queued').length,
    outbox: outboxRows,
    workers: {
      ffmpeg: true,
      chromium: true,
      offlineAudioPipeline: true,
      llmJudgeAvailable: Boolean(process.env.BUILT_IN_FORGE_API_KEY || process.env.MANUS_API_KEY),
    },
  });
});

opsRouter.post('/admin/jobs/run-retention', requireAuth, requirePlatformAdmin, async (_req, res) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const expired = await db.select().from(calls).where(lt(calls.startedAt, cutoff));
  await db.insert(jobRuns).values({
    kind: 'retention_sweep',
    status: 'done',
    startedAt: new Date(),
    finishedAt: new Date(),
    summary: `Manual retention sweep checked ${expired.length} calls older than 30 days.`,
  });
  res.json({ ok: true, checked: expired.length });
});
