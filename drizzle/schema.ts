/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  float,
} from "drizzle-orm/mysql-core";

// ============================================================================
// 1. IDENTITY & TENANCY
// ============================================================================

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).unique(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  platformRole: mysqlEnum("platformRole", ["user", "platform_admin"]).default("user").notNull(),
  theme: mysqlEnum("theme", ["dark", "light"]).default("dark").notNull(),
  failedLogins: int("failedLogins").default(0).notNull(),
  lockedUntil: timestamp("lockedUntil"),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const organizations = mysqlTable("organizations", {
  id: int("id").autoincrement().primaryKey(),
  kind: mysqlEnum("kind", ["agency", "business"]).default("agency").notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  retentionJson: json("retentionJson").$type<{ audioDays: number; transcriptDays: number }>().notNull(),
  redactionJson: json("redactionJson")
    .$type<{ phone: boolean; card: boolean; aadhaar: boolean; bank: boolean; email: boolean; otp: boolean; bleepAudio: boolean }>()
    .notNull(),
  watermarkOn: boolean("watermarkOn").default(true).notNull(),
  minutesUsed: float("minutesUsed").default(0).notNull(),
  isDemo: boolean("isDemo").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const sessions = mysqlTable(
  "sessions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    orgId: int("orgId"),
    tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expiresAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const memberships = mysqlTable(
  "memberships",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    userId: int("userId").notNull(),
    role: mysqlEnum("role", ["owner", "qa_lead", "reviewer", "developer", "client_viewer"]).notNull(),
    clientIdsJson: json("clientIdsJson").$type<number[]>(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("memberships_org_idx").on(t.orgId), index("memberships_user_idx").on(t.userId)],
);

export const invites = mysqlTable(
  "invites",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    role: mysqlEnum("role", ["owner", "qa_lead", "reviewer", "developer", "client_viewer"]).notNull(),
    clientIdsJson: json("clientIdsJson").$type<number[]>(),
    tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expiresAt").notNull(),
    usedAt: timestamp("usedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("invites_org_idx").on(t.orgId)],
);

export const passwordResets = mysqlTable(
  "password_resets",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expiresAt").notNull(),
    usedAt: timestamp("usedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("pw_resets_user_idx").on(t.userId)],
);

export const clients = mysqlTable(
  "clients",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    contactEmail: varchar("contactEmail", { length: 320 }),
    contactPhone: varchar("contactPhone", { length: 64 }),
    reportSchedule: varchar("reportSchedule", { length: 64 }).default("weekly_monday").notNull(),
    allowClientAudio: boolean("allowClientAudio").default(true).notNull(),
    deletedAt: timestamp("deletedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("clients_org_idx").on(t.orgId)],
);

// ============================================================================
// 2. AGENTS, VERSIONS, KNOWLEDGE PACKS & INTEGRATIONS
// ============================================================================

export const agents = mysqlTable(
  "agents",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    clientId: int("clientId").notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    platform: mysqlEnum("platform", ["vapi", "retell", "twilio", "exotel", "other"]).default("vapi").notNull(),
    phone: varchar("phone", { length: 64 }).notNull(),
    languagesJson: json("languagesJson").$type<string[]>().notNull(),
    currentVersionId: int("currentVersionId"),
    status: mysqlEnum("status", ["active", "paused"]).default("active").notNull(),
    deletedAt: timestamp("deletedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("agents_org_idx").on(t.orgId), index("agents_client_idx").on(t.clientId)],
);

export const agentVersions = mysqlTable(
  "agent_versions",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    label: varchar("label", { length: 64 }).notNull(),
    notes: text("notes"),
    promptSpec: text("promptSpec"),
    releasedAt: timestamp("releasedAt").defaultNow().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("versions_org_idx").on(t.orgId), index("versions_agent_idx").on(t.agentId)],
);

export const knowledgePacks = mysqlTable(
  "knowledge_packs",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    versionId: int("versionId"),
    factsJson: json("factsJson")
      .$type<Array<{ key: string; value: string; category: string }>>()
      .notNull(),
    calendarRulesJson: json("calendarRulesJson")
      .$type<{
        openDays: string[];
        closedDays: string[];
        openTime: string;
        closeTime: string;
        slotLengthMin: number;
        services: Array<{ name: string; durationMin: number; priceInr?: number }>;
      }>()
      .notNull(),
    mustSayJson: json("mustSayJson").$type<Array<{ phrase: string; withinSec: number; label: string }>>().notNull(),
    neverSayJson: json("neverSayJson").$type<string[]>().notNull(),
    escalationJson: json("escalationJson")
      .$type<{ triggers: string[]; maxTurnsBeforeHandover: number; targetNumber: string; instructions: string }>()
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("kp_org_idx").on(t.orgId), index("kp_agent_idx").on(t.agentId)],
);

export const webhooksIn = mysqlTable(
  "webhooks_in",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    secretHash: varchar("secretHash", { length: 128 }).notNull(),
    secretCipher: varchar("secretCipher", { length: 256 }), // encrypted for demo test button / HMAC verification
    prevSecretCipher: varchar("prevSecretCipher", { length: 256 }),
    graceUntil: timestamp("graceUntil"),
    lastEventAt: timestamp("lastEventAt"),
    status: mysqlEnum("status", ["active", "disabled"]).default("active").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("webhooks_org_idx").on(t.orgId), index("webhooks_agent_idx").on(t.agentId)],
);

export const webhookEvents = mysqlTable(
  "webhook_events",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    externalEventId: varchar("externalEventId", { length: 128 }).notNull(),
    receivedAt: timestamp("receivedAt").defaultNow().notNull(),
  },
  (t) => [index("wh_events_agent_ext_idx").on(t.agentId, t.externalEventId)],
);

export const integrations = mysqlTable(
  "integrations",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    kind: mysqlEnum("kind", ["vapi", "retell", "twilio", "exotel", "email", "webhook_out"]).notNull(),
    status: mysqlEnum("status", ["connected", "disconnected", "disabled"]).default("connected").notNull(),
    simulated: boolean("simulated").default(true).notNull(),
    settingsJson: json("settingsJson").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("integrations_org_idx").on(t.orgId)],
);

// ============================================================================
// 3. CALLS, TRANSCRIPTS, EVALUATIONS & CLUSTERS
// ============================================================================

export const calls = mysqlTable(
  "calls",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    versionId: int("versionId"),
    externalId: varchar("externalId", { length: 128 }),
    source: mysqlEnum("source", ["webhook", "upload", "simulated", "test"]).default("simulated").notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    durationMs: int("durationMs").default(0).notNull(),
    callerHash: varchar("callerHash", { length: 64 }).notNull(),
    language: varchar("language", { length: 16 }).default("en").notNull(),
    consent: boolean("consent").default(true).notNull(),
    recordingPath: varchar("recordingPath", { length: 512 }),
    redactedRecordingPath: varchar("redactedRecordingPath", { length: 512 }),
    outcome: mysqlEnum("outcome", ["booked", "resolved", "escalated", "abandoned", "unknown"])
      .default("unknown")
      .notNull(),
    intent: varchar("intent", { length: 64 }).default("enquiry").notNull(),
    score: int("score").default(100).notNull(),
    band: mysqlEnum("band", ["good", "needs_review", "failing"]).default("good").notNull(),
    latencyP95Ms: int("latencyP95Ms").default(0).notNull(),
    status: mysqlEnum("status", ["ingested", "transcribing", "evaluating", "done", "failed"])
      .default("done")
      .notNull(),
    needsReview: boolean("needsReview").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("calls_org_idx").on(t.orgId),
    index("calls_agent_idx").on(t.agentId),
    index("calls_started_idx").on(t.startedAt),
    index("calls_band_idx").on(t.band),
  ],
);

export const turns = mysqlTable(
  "turns",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    callId: int("callId").notNull(),
    idx: int("idx").notNull(),
    speaker: mysqlEnum("speaker", ["caller", "agent"]).notNull(),
    startMs: int("startMs").notNull(),
    endMs: int("endMs").notNull(),
    textRedacted: text("textRedacted").notNull(),
    confidence: float("confidence").default(0.95).notNull(),
    latencyMs: int("latencyMs").default(0).notNull(),
    languageDetected: varchar("languageDetected", { length: 16 }).default("en").notNull(),
  },
  (t) => [index("turns_call_idx").on(t.callId), index("turns_org_idx").on(t.orgId)],
);

export const bookingsClaimed = mysqlTable(
  "bookings_claimed",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    callId: int("callId").notNull(),
    service: varchar("service", { length: 128 }).notNull(),
    slotStart: varchar("slotStart", { length: 64 }).notNull(),
    slotEnd: varchar("slotEnd", { length: 64 }),
    sourceTurn: int("sourceTurn").notNull(),
    valid: boolean("valid").default(true).notNull(),
    reason: varchar("reason", { length: 256 }),
  },
  (t) => [index("bookings_call_idx").on(t.callId)],
);

export const evaluations = mysqlTable(
  "evaluations",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    callId: int("callId").notNull(),
    evaluatorKey: varchar("evaluatorKey", { length: 64 }).notNull(),
    verdict: mysqlEnum("verdict", ["pass", "warn", "fail", "not_applicable"]).notNull(),
    severity: mysqlEnum("severity", ["critical", "major", "minor"]).notNull(),
    scoreImpact: int("scoreImpact").default(0).notNull(),
    evidenceJson: json("evidenceJson")
      .$type<{
        turnIndexes: number[];
        quotes: string[];
        expected?: string;
        actual?: string;
        timestampMs?: number;
        summary?: string;
      }>()
      .notNull(),
    judge: mysqlEnum("judge", ["rule", "llm"]).default("rule").notNull(),
    llmConfidence: float("llmConfidence"),
    disagreement: boolean("disagreement").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("evals_call_idx").on(t.callId), index("evals_org_idx").on(t.orgId)],
);

export const overrides = mysqlTable(
  "overrides",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    evaluationId: int("evaluationId").notNull(),
    reviewerId: int("reviewerId").notNull(),
    verdict: mysqlEnum("verdict", ["pass", "warn", "fail", "not_applicable"]).notNull(),
    note: text("note"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("overrides_eval_idx").on(t.evaluationId), index("overrides_org_idx").on(t.orgId)],
);

export const clusters = mysqlTable(
  "clusters",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    versionId: int("versionId"),
    tag: varchar("tag", { length: 64 }).notNull(),
    signature: varchar("signature", { length: 256 }).notNull(),
    title: varchar("title", { length: 256 }).notNull(),
    intent: varchar("intent", { length: 64 }).notNull(),
    firstSeen: timestamp("firstSeen").defaultNow().notNull(),
    lastSeen: timestamp("lastSeen").defaultNow().notNull(),
    count: int("count").default(1).notNull(),
    baselineAvg: float("baselineAvg").default(0).notNull(),
    spikeDetected: boolean("spikeDetected").default(false).notNull(),
    trendJson: json("trendJson").$type<number[]>().notNull(),
    status: mysqlEnum("status", ["open", "monitoring", "resolved"]).default("open").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("clusters_org_idx").on(t.orgId), index("clusters_agent_idx").on(t.agentId)],
);

export const failureTags = mysqlTable(
  "failure_tags",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    callId: int("callId").notNull(),
    tag: varchar("tag", { length: 64 }).notNull(),
    clusterId: int("clusterId"),
  },
  (t) => [
    index("ftags_call_idx").on(t.callId),
    index("ftags_cluster_idx").on(t.clusterId),
    index("ftags_org_idx").on(t.orgId),
  ],
);

// ============================================================================
// 4. TEST SUITES, SCENARIOS & RUNS
// ============================================================================

export const testSuites = mysqlTable(
  "test_suites",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description"),
    deletedAt: timestamp("deletedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("suites_org_idx").on(t.orgId), index("suites_agent_idx").on(t.agentId)],
);

export const scenarios = mysqlTable(
  "scenarios",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    suiteId: int("suiteId").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    personaJson: json("personaJson")
      .$type<{ name: string; language: string; accent: string; temperament: string }>()
      .notNull(),
    goal: text("goal").notNull(),
    mode: mysqlEnum("mode", ["scripted", "goal_driven"]).default("scripted").notNull(),
    turnsJson: json("turnsJson").$type<Array<{ speaker: string; text: string }>>().notNull(),
    expectationsJson: json("expectationsJson")
      .$type<{
        expectedOutcome?: string;
        mustMention?: string[];
        mustNotMention?: string[];
        bookingMustBeValid?: boolean;
        maxLatencyP95Ms?: number;
        disclosureRequired?: boolean;
        languageHeld?: string;
      }>()
      .notNull(),
    critical: boolean("critical").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("scenarios_suite_idx").on(t.suiteId), index("scenarios_org_idx").on(t.orgId)],
);

export const testRuns = mysqlTable(
  "test_runs",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    suiteId: int("suiteId").notNull(),
    versionId: int("versionId").notNull(),
    mode: mysqlEnum("mode", ["spec_simulation", "uploaded_replay", "simulated_platform"])
      .default("simulated_platform")
      .notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    finishedAt: timestamp("finishedAt"),
    status: mysqlEnum("status", ["queued", "running", "completed", "failed"]).default("completed").notNull(),
    releaseVerdict: mysqlEnum("releaseVerdict", ["ready", "blocked", "pending"]).default("pending").notNull(),
    summaryJson: json("summaryJson")
      .$type<{ total: number; passed: number; failed: number; criticalFailed: number; avgScore: number }>()
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("runs_suite_idx").on(t.suiteId), index("runs_org_idx").on(t.orgId)],
);

export const testResults = mysqlTable(
  "test_results",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    runId: int("runId").notNull(),
    scenarioId: int("scenarioId").notNull(),
    callId: int("callId"),
    verdict: mysqlEnum("verdict", ["pass", "fail"]).notNull(),
    failedAssertionsJson: json("failedAssertionsJson").$type<string[]>().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("results_run_idx").on(t.runId), index("results_org_idx").on(t.orgId)],
);

// ============================================================================
// 5. ALERTS, INCIDENTS & REPORTS
// ============================================================================

export const alertRules = mysqlTable(
  "alert_rules",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId"),
    clientId: int("clientId"),
    name: varchar("name", { length: 200 }).notNull(),
    metric: mysqlEnum("metric", ["score_avg", "failure_rate", "critical_count", "latency_p95"]).notNull(),
    threshold: float("threshold").notNull(),
    windowMinutes: int("windowMinutes").default(60).notNull(),
    channelsJson: json("channelsJson").$type<{ inApp: boolean; email: boolean; webhookUrl?: string }>().notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("alert_rules_org_idx").on(t.orgId)],
);

export const incidents = mysqlTable(
  "incidents",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    agentId: int("agentId").notNull(),
    clientId: int("clientId").notNull(),
    title: varchar("title", { length: 256 }).notNull(),
    severity: mysqlEnum("severity", ["critical", "major", "minor"]).default("critical").notNull(),
    status: mysqlEnum("status", ["open", "investigating", "resolved"]).default("open").notNull(),
    ownerId: int("ownerId"),
    openedAt: timestamp("openedAt").defaultNow().notNull(),
    resolvedAt: timestamp("resolvedAt"),
    resolvedVersionId: int("resolvedVersionId"),
    notesJson: json("notesJson")
      .$type<Array<{ id: string; authorName: string; text: string; createdAt: string }>>()
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("incidents_org_idx").on(t.orgId), index("incidents_agent_idx").on(t.agentId)],
);

export const alerts = mysqlTable(
  "alerts",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    ruleId: int("ruleId").notNull(),
    agentId: int("agentId").notNull(),
    value: float("value").notNull(),
    message: varchar("message", { length: 300 }).notNull(),
    firedAt: timestamp("firedAt").defaultNow().notNull(),
    incidentId: int("incidentId"),
  },
  (t) => [index("alerts_org_idx").on(t.orgId), index("alerts_incident_idx").on(t.incidentId)],
);

export const reports = mysqlTable(
  "reports",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    clientId: int("clientId").notNull(),
    periodLabel: varchar("periodLabel", { length: 128 }).notNull(),
    periodStart: timestamp("periodStart").notNull(),
    periodEnd: timestamp("periodEnd").notNull(),
    summaryJson: json("summaryJson")
      .$type<{
        totalCalls: number;
        avgScore: number;
        goodPct: number;
        reviewPct: number;
        failingPct: number;
        topClusters: Array<{ title: string; count: number; tag: string }>;
        incidentsCount: number;
        resolvedIncidentsCount: number;
        nextSteps: string[];
      }>()
      .notNull(),
    pdfPath: varchar("pdfPath", { length: 512 }),
    shareTokenHash: varchar("shareTokenHash", { length: 64 }).notNull().unique(),
    shareTokenDemo: varchar("shareTokenDemo", { length: 64 }),
    expiresAt: timestamp("expiresAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("reports_org_idx").on(t.orgId), index("reports_client_idx").on(t.clientId)],
);

// ============================================================================
// 6. SYSTEM, QUEUE, AUDIT & VIDEOS
// ============================================================================

export const outbox = mysqlTable(
  "outbox",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId"),
    toEmail: varchar("toEmail", { length: 320 }).notNull(),
    subject: varchar("subject", { length: 256 }).notNull(),
    bodyText: text("bodyText").notNull(),
    metadataJson: json("metadataJson").$type<Record<string, unknown>>(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("outbox_org_idx").on(t.orgId)],
);

export const usageEvents = mysqlTable(
  "usage_events",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    callId: int("callId"),
    minutes: float("minutes").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("usage_org_idx").on(t.orgId)],
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId").notNull(),
    userId: int("userId"),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body").notNull(),
    link: varchar("link", { length: 256 }),
    readAt: timestamp("readAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("notif_org_idx").on(t.orgId)],
);

export const auditLog = mysqlTable(
  "audit_log",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId"),
    userId: int("userId"),
    action: varchar("action", { length: 128 }).notNull(),
    entityType: varchar("entityType", { length: 64 }).notNull(),
    entityId: varchar("entityId", { length: 64 }),
    metadataJson: json("metadataJson").$type<Record<string, unknown>>(),
    ipAddress: varchar("ipAddress", { length: 64 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [index("audit_org_idx").on(t.orgId), index("audit_action_idx").on(t.action)],
);

export const jobs = mysqlTable(
  "jobs",
  {
    id: int("id").autoincrement().primaryKey(),
    orgId: int("orgId"),
    kind: varchar("kind", { length: 64 }).notNull(),
    payloadJson: json("payloadJson").$type<Record<string, unknown>>().notNull(),
    status: mysqlEnum("status", ["queued", "running", "done", "failed"]).default("queued").notNull(),
    attempts: int("attempts").default(0).notNull(),
    maxAttempts: int("maxAttempts").default(3).notNull(),
    lockedAt: timestamp("lockedAt"),
    runAt: timestamp("runAt").defaultNow().notNull(),
    lastError: text("lastError"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("jobs_status_idx").on(t.status)],
);

export const jobRuns = mysqlTable(
  "job_runs",
  {
    id: int("id").autoincrement().primaryKey(),
    jobId: int("jobId"),
    kind: varchar("kind", { length: 64 }).notNull(),
    status: mysqlEnum("status", ["running", "done", "failed"]).default("done").notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    finishedAt: timestamp("finishedAt"),
    summary: text("summary"),
    error: text("error"),
  },
  (t) => [index("job_runs_kind_idx").on(t.kind)],
);

export const videos = mysqlTable("videos", {
  id: int("id").autoincrement().primaryKey(),
  kind: mysqlEnum("kind", ["film", "feature_clip"]).notNull(),
  chapter: varchar("chapter", { length: 32 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  durationS: float("durationS").default(115).notNull(),
  filePathsJson: json("filePathsJson")
    .$type<{ mp4_1080p?: string; mp4_720p?: string; webm_1080p?: string }>()
    .notNull(),
  captionsPath: varchar("captionsPath", { length: 512 }),
  chaptersPath: varchar("chaptersPath", { length: 512 }),
  posterPath: varchar("posterPath", { length: 512 }),
  transcriptText: text("transcriptText"),
  appVersion: varchar("appVersion", { length: 32 }).default("1.0.0").notNull(),
  syncPassed: boolean("syncPassed").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
