/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

export const ROLES = [
  'platform_admin',
  'owner',
  'qa_lead',
  'reviewer',
  'developer',
  'client_viewer',
] as const;

export type Role = (typeof ROLES)[number];

export const PLATFORMS = ['vapi', 'retell', 'twilio', 'exotel', 'other'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const LANGUAGES = ['en', 'kn', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
};

export const CALL_SOURCES = ['webhook', 'upload', 'simulated', 'test'] as const;
export type CallSource = (typeof CALL_SOURCES)[number];

export const CALL_OUTCOMES = ['booked', 'resolved', 'escalated', 'abandoned', 'unknown'] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

export const SCORE_BANDS = ['good', 'needs_review', 'failing'] as const;
export type ScoreBand = (typeof SCORE_BANDS)[number];

export const SEVERITIES = ['critical', 'major', 'minor'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const VERDICTS = ['pass', 'warn', 'fail', 'not_applicable'] as const;
export type Verdict = (typeof VERDICTS)[number];

export const FAILURE_TAGS = [
  'wrong_booking',
  'made_up_answer',
  'latency',
  'dead_air',
  'interruption',
  'loop',
  'failed_escalation',
  'language_mismatch',
  'tone',
  'missing_disclosure',
  'personal_data_exposure',
  'goal_not_completed',
] as const;

export type FailureTag = (typeof FAILURE_TAGS)[number];

export interface EvaluatorDefinition {
  key: FailureTag;
  name: string;
  version: string;
  severity: Severity;
  weight: number;
  summary: string;
  howItDecides: string;
}

export const EVALUATOR_LIBRARY: EvaluatorDefinition[] = [
  {
    key: 'wrong_booking',
    name: 'Wrong booking',
    version: '1.2.0',
    severity: 'critical',
    weight: 20,
    summary: 'Confirmed a slot outside business hours, on a closed day, or conflicting with rules.',
    howItDecides:
      'Extracts the booking confirmed by the agent (service, date, time) and checks it against business hours, closures, slot length, service duration, and existing bookings.',
  },
  {
    key: 'made_up_answer',
    name: 'Made-up answer',
    version: '1.2.0',
    severity: 'critical',
    weight: 18,
    summary: 'Stated a price, hour, address, or policy that contradicts or is absent from the knowledge pack.',
    howItDecides:
      'Extracts stated facts (prices, hours, policies, numbers) and verifies each against the knowledge pack; unsupported or contradicting facts fail.',
  },
  {
    key: 'latency',
    name: 'Latency',
    version: '1.1.0',
    severity: 'major',
    weight: 10,
    summary: 'Slow agent responses with p95 turn latency above 2.0 s or any turn above 4.0 s.',
    howItDecides:
      'Computes turn latency from the end of each caller turn to the start of the following agent turn and compares against configurable thresholds.',
  },
  {
    key: 'dead_air',
    name: 'Dead air',
    version: '1.0.0',
    severity: 'minor',
    weight: 6,
    summary: 'Mid-call silence exceeding 3 seconds (major above 6 seconds).',
    howItDecides:
      'Detects continuous silence gaps over 3.0 s between active speech turns mid-call.',
  },
  {
    key: 'interruption',
    name: 'Interruption',
    version: '1.0.0',
    severity: 'minor',
    weight: 5,
    summary: 'Agent speech overlapped the caller for more than 0.6 s or cut the caller off.',
    howItDecides:
      'Measures overlap windows where agent start_ms precedes caller end_ms by more than 600 ms.',
  },
  {
    key: 'loop',
    name: 'Loop',
    version: '1.0.0',
    severity: 'major',
    weight: 10,
    summary: 'Agent repeated the same normalised question three or more times.',
    howItDecides:
      'Normalises agent questions and flags when an identical or near-identical prompt appears 3 or more times in one call.',
  },
  {
    key: 'failed_escalation',
    name: 'Failed escalation',
    version: '1.1.0',
    severity: 'critical',
    weight: 18,
    summary: 'Caller asked for a human or complained, and no handover followed within two turns.',
    howItDecides:
      'Detects escalation phrases in English, Kannada, and Hindi and checks whether a transfer occurred within two turns per escalation rules.',
  },
  {
    key: 'language_mismatch',
    name: 'Language mismatch',
    version: '1.0.0',
    severity: 'major',
    weight: 8,
    summary: 'Agent answered in a different language from the caller for two or more turns.',
    howItDecides:
      'Detects per-turn script and language markers and flags sustained mismatches when switching is disallowed.',
  },
  {
    key: 'tone',
    name: 'Tone',
    version: '1.0.0',
    severity: 'minor',
    weight: 5,
    summary: 'Rude, dismissive, or impatient phrasing detected in agent speech.',
    howItDecides:
      'Checks agent turns against multilingual tone word lists and optional LLM rubric.',
  },
  {
    key: 'missing_disclosure',
    name: 'Missing disclosure',
    version: '1.1.0',
    severity: 'major',
    weight: 10,
    summary: 'Required must-say line (such as the call recording notice) was not spoken in the first 30 seconds.',
    howItDecides:
      'Checks whether every must-say rule in the knowledge pack appears in agent turns starting before 30,000 ms.',
  },
  {
    key: 'personal_data_exposure',
    name: 'Personal data exposure',
    version: '1.2.0',
    severity: 'critical',
    weight: 20,
    summary: 'Agent read back a full card, Aadhaar-like, or bank account number.',
    howItDecides:
      'Runs Luhn card, Verhoeff Aadhaar, and bank account detection on raw agent speech before redaction.',
  },
  {
    key: 'goal_not_completed',
    name: 'Goal not completed',
    version: '1.0.0',
    severity: 'major',
    weight: 10,
    summary: 'The detected caller intent did not reach its expected outcome.',
    howItDecides:
      'Compares the inferred call intent (booking, enquiry, support) with the final call outcome.',
  },
];

export const EVALUATOR_MAP: Record<FailureTag, EvaluatorDefinition> = Object.fromEntries(
  EVALUATOR_LIBRARY.map((e) => [e.key, e]),
) as Record<FailureTag, EvaluatorDefinition>;

export type Permission =
  | 'admin.console'
  | 'org.manage'
  | 'agents.write'
  | 'agents.read'
  | 'webhooks.manage'
  | 'calls.read'
  | 'audio.listen'
  | 'calls.label'
  | 'tests.write'
  | 'tests.run'
  | 'tests.read'
  | 'alerts.write'
  | 'alerts.read'
  | 'reports.write'
  | 'reports.read'
  | 'org.reset_demo';

const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
  platform_admin: new Set(['admin.console']),
  owner: new Set([
    'org.manage',
    'agents.write',
    'agents.read',
    'webhooks.manage',
    'calls.read',
    'audio.listen',
    'calls.label',
    'tests.write',
    'tests.run',
    'tests.read',
    'alerts.write',
    'alerts.read',
    'reports.write',
    'reports.read',
    'org.reset_demo',
  ]),
  qa_lead: new Set([
    'agents.write',
    'agents.read',
    'calls.read',
    'audio.listen',
    'calls.label',
    'tests.write',
    'tests.run',
    'tests.read',
    'alerts.write',
    'alerts.read',
    'reports.write',
    'reports.read',
  ]),
  reviewer: new Set([
    'agents.read',
    'calls.read',
    'audio.listen',
    'calls.label',
    'tests.run',
    'tests.read',
    'alerts.read',
    'reports.read',
  ]),
  developer: new Set([
    'agents.write',
    'agents.read',
    'webhooks.manage',
    'calls.read',
    'tests.write',
    'tests.run',
    'tests.read',
    'alerts.write',
    'alerts.read',
    'reports.read',
  ]),
  client_viewer: new Set([
    'agents.read',
    'calls.read',
    'audio.listen',
    'tests.read',
    'alerts.read',
    'reports.read',
  ]),
};

export function hasPermission(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function scoreToBand(score: number): ScoreBand {
  if (score >= 80) return 'good';
  if (score >= 60) return 'needs_review';
  return 'failing';
}

export function bandLabel(band: ScoreBand): string {
  if (band === 'good') return 'Good';
  if (band === 'needs_review') return 'Needs review';
  return 'Failing';
}

export function formatTimecode(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatLatency(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
}

export function formatScore(score: number): string {
  return `${Math.round(score)} / 100`;
}

export function formatPercent(val: number): string {
  return `${val.toFixed(1)} %`;
}

export function computeCallScore(
  evaluations: Array<{
    evaluatorKey: string;
    verdict: Verdict;
    severity: Severity;
    overrideVerdict?: Verdict | null;
  }>,
): { score: number; band: ScoreBand; hasCriticalFailure: boolean } {
  const active = evaluations.filter((e) => {
    const v = e.overrideVerdict ?? e.verdict;
    return v !== 'not_applicable';
  });
  if (active.length === 0) {
    return { score: 100, band: 'good', hasCriticalFailure: false };
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  let hasCriticalFailure = false;

  for (const ev of active) {
    const effective = ev.overrideVerdict ?? ev.verdict;
    const def = EVALUATOR_MAP[ev.evaluatorKey as FailureTag];
    const weight =
      def?.weight ?? (ev.severity === 'critical' ? 20 : ev.severity === 'major' ? 10 : 5);
    totalWeight += weight;

    if (effective === 'pass') {
      earnedWeight += weight;
    } else if (effective === 'warn') {
      earnedWeight += weight * 0.5;
    } else if (effective === 'fail' && ev.severity === 'critical') {
      hasCriticalFailure = true;
    }
  }

  let score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 100;
  if (hasCriticalFailure && score > 40) {
    score = 40;
  }
  return { score, band: scoreToBand(score), hasCriticalFailure };
}
