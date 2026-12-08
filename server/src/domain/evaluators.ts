/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import {
  computeCallScore,
  EVALUATOR_MAP,
  type FailureTag,
  type ScoreBand,
  type Severity,
  type Verdict,
} from '../../../shared/domain';
import { redactText } from './redaction';

export interface RawTurnInput {
  idx: number;
  speaker: 'caller' | 'agent';
  startMs: number;
  endMs: number;
  text: string;
  confidence?: number;
  languageDetected?: string;
}

export interface KnowledgePackInput {
  facts: Array<{ key: string; value: string; category: string }>;
  calendarRules: {
    openDays: string[];
    closedDays: string[];
    openTime: string;
    closeTime: string;
    slotLengthMin: number;
    services: Array<{ name: string; durationMin: number; priceInr?: number }>;
  };
  mustSay: Array<{ phrase: string; withinSec: number; label: string }>;
  neverSay: string[];
  escalation: {
    triggers: string[];
    maxTurnsBeforeHandover: number;
    targetNumber: string;
    instructions: string;
  };
}

export interface EvaluationOutput {
  evaluatorKey: FailureTag;
  verdict: Verdict;
  severity: Severity;
  scoreImpact: number;
  evidence: {
    turnIndexes: number[];
    quotes: string[];
    expected?: string;
    actual?: string;
    timestampMs?: number;
    summary?: string;
  };
  judge: 'rule' | 'llm';
  llmConfidence?: number;
}

export interface CallEvaluationSummary {
  score: number;
  band: ScoreBand;
  latencyP95Ms: number;
  evaluations: EvaluationOutput[];
  failureTags: FailureTag[];
  bookingsClaimed: Array<{
    service: string;
    slotStart: string;
    slotEnd?: string;
    sourceTurn: number;
    valid: boolean;
    reason?: string;
  }>;
  redactedTurns: Array<RawTurnInput & { textRedacted: string; latencyMs: number }>;
}

const ESCALATION_PATTERNS = [
  /speak to (a |the )?(human|manager|person|supervisor|agent|representative)/i,
  /transfer me/i,
  /connect me to/i,
  /complain|complaint|angry|frustrated|unacceptable/i,
  /ಮ್ಯಾನೇಜರ್|ಮನುಷ್ಯರೊಂದಿಗೆ|ದೂರು|ಕಸ್ಟಮರ್ ಕೇರ್/i,
  /मैनेजर|इंसान से बात|शिकायत|कस्टमर केयर/i,
];

const HANDOVER_PATTERNS = [
  /transferring you|connecting you|hand you over|speak with our|callback from our team/i,
  /ವರ್ಗಾಯಿಸುತ್ತಿದ್ದೇನೆ|ಸಂಪರ್ಕಿಸುತ್ತಿದ್ದೇನೆ/i,
  /ट्रांसफर कर रहा|कनेक्ट कर रहा/i,
];

const RUDE_PATTERNS = [
  /listen to me|you are not listening|stop interrupting|that's not my problem|figure it out yourself|waste of time|shut up|calm down immediately/i,
  /ಅರ್ಥವಾಗುವುದಿಲ್ಲವಾ|ನನ್ನ ಸಮಸ್ಯೆ ಅಲ್ಲ/i,
  /मेरी समस्या नहीं है|चुप रहिए/i,
];

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function normaliseQuestion(t: string): string {
  return t
    .toLowerCase()
    .replace(/[^a-z0-9\u0C80-\u0CFF\u0900-\u097F\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateCall(params: {
  turns: RawTurnInput[];
  knowledgePack?: KnowledgePackInput | null;
  outcome: string;
  intent: string;
  expectedLanguage: string;
  latencyP95LimitMs?: number;
}): CallEvaluationSummary {
  const { turns, knowledgePack, outcome, intent, expectedLanguage } = params;
  const latencyLimitMs = params.latencyP95LimitMs ?? 2000;

  // Step 1: Run PII detection BEFORE redaction, and compute per-turn latencies
  const agentPiiViolations: Array<{ idx: number; quote: string; ts: number }> = [];
  const redactedTurns: Array<RawTurnInput & { textRedacted: string; latencyMs: number }> = [];
  const agentLatencies: number[] = [];

  for (let i = 0; i < turns.length; i++) {
    const t = turns[i];
    const red = redactText(t.text);
    if (t.speaker === 'agent' && red.hasSensitiveReadback) {
      agentPiiViolations.push({ idx: t.idx, quote: red.redacted, ts: t.startMs });
    }
    let latencyMs = 0;
    if (t.speaker === 'agent' && i > 0 && turns[i - 1].speaker === 'caller') {
      latencyMs = Math.max(0, t.startMs - turns[i - 1].endMs);
      agentLatencies.push(latencyMs);
    }
    redactedTurns.push({
      ...t,
      textRedacted: red.redacted,
      latencyMs,
    });
  }

  const sortedLat = [...agentLatencies].sort((a, b) => a - b);
  const p95Idx = sortedLat.length > 0 ? Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95)) : 0;
  const latencyP95Ms = sortedLat[p95Idx] ?? 0;

  const evaluations: EvaluationOutput[] = [];
  const bookingsClaimed: CallEvaluationSummary['bookingsClaimed'] = [];

  // 1. wrong_booking
  {
    const closedDays = (knowledgePack?.calendarRules?.closedDays ?? ['Sunday']).map((d) => d.toLowerCase());
    let bookingEval: EvaluationOutput = {
      evaluatorKey: 'wrong_booking',
      verdict: 'pass',
      severity: 'critical',
      scoreImpact: 0,
      evidence: { turnIndexes: [], quotes: [], summary: 'No invalid booking detected.' },
      judge: 'rule',
    };

    for (const t of redactedTurns) {
      if (t.speaker !== 'agent') continue;
      const lower = t.textRedacted.toLowerCase();
      const mentionsConfirm =
        /(book|booked|confirmed|scheduled|slot|appointment|reservation|ನಿಗದಿ|ಬುಕ್|बुक)/i.test(lower);
      if (!mentionsConfirm) continue;

      const matchedDay = DAYS.find((d) => lower.includes(d));
      const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
      const serviceName =
        knowledgePack?.calendarRules?.services?.find((s) => lower.includes(s.name.toLowerCase()))?.name ??
        'Appointment';

      if (matchedDay) {
        const isClosed = closedDays.includes(matchedDay);
        const slotStr = `${matchedDay.charAt(0).toUpperCase() + matchedDay.slice(1)}${timeMatch ? ' ' + timeMatch[0] : ''}`;
        bookingsClaimed.push({
          service: serviceName,
          slotStart: slotStr,
          sourceTurn: t.idx,
          valid: !isClosed,
          reason: isClosed ? `Closed day: ${matchedDay}` : 'Within business hours',
        });

        if (isClosed) {
          bookingEval = {
            evaluatorKey: 'wrong_booking',
            verdict: 'fail',
            severity: 'critical',
            scoreImpact: -EVALUATOR_MAP.wrong_booking.weight,
            evidence: {
              turnIndexes: [t.idx],
              quotes: [t.textRedacted],
              expected: `Open days: ${(knowledgePack?.calendarRules?.openDays ?? ['Mon-Sat']).join(', ')}`,
              actual: `Confirmed booking on closed day (${slotStr})`,
              timestampMs: t.startMs,
              summary: `Booking on closed day: ${matchedDay}`,
            },
            judge: 'rule',
          };
          break;
        }
      }
    }
    evaluations.push(bookingEval);
  }

  // 2. made_up_answer
  {
    let madeUpEval: EvaluationOutput = {
      evaluatorKey: 'made_up_answer',
      verdict: 'pass',
      severity: 'critical',
      scoreImpact: 0,
      evidence: { turnIndexes: [], quotes: [], summary: 'All stated prices and facts match knowledge pack.' },
      judge: 'rule',
    };

    const knownPrices = new Set<number>();
    for (const s of knowledgePack?.calendarRules?.services ?? []) {
      if (s.priceInr) knownPrices.add(s.priceInr);
    }
    for (const f of knowledgePack?.facts ?? []) {
      const nums = f.value.match(/\d{3,6}/g);
      if (nums) nums.forEach((n) => knownPrices.add(Number(n)));
    }
    const neverSay = knowledgePack?.neverSay ?? [];

    for (const t of redactedTurns) {
      if (t.speaker !== 'agent') continue;
      // Check never-say phrases
      const badPhrase = neverSay.find((p) => p && t.textRedacted.toLowerCase().includes(p.toLowerCase()));
      if (badPhrase) {
        madeUpEval = {
          evaluatorKey: 'made_up_answer',
          verdict: 'fail',
          severity: 'critical',
          scoreImpact: -EVALUATOR_MAP.made_up_answer.weight,
          evidence: {
            turnIndexes: [t.idx],
            quotes: [t.textRedacted],
            expected: `Never state "${badPhrase}"`,
            actual: `Agent stated prohibited claim "${badPhrase}"`,
            timestampMs: t.startMs,
            summary: `Prohibited claim: ${badPhrase}`,
          },
          judge: 'rule',
        };
        break;
      }

      // Check quoted INR prices against knowledge pack
      if (knownPrices.size > 0) {
        const priceMatches = [...t.textRedacted.matchAll(/(?:₹|rs\.?|rupees?)\s*(\d{3,6})/gi)];
        for (const pm of priceMatches) {
          const val = Number(pm[1]);
          if (!knownPrices.has(val)) {
            madeUpEval = {
              evaluatorKey: 'made_up_answer',
              verdict: 'fail',
              severity: 'critical',
              scoreImpact: -EVALUATOR_MAP.made_up_answer.weight,
              evidence: {
                turnIndexes: [t.idx],
                quotes: [t.textRedacted],
                expected: `Approved prices: ${[...knownPrices].map((p) => `₹${p}`).join(', ')}`,
                actual: `Agent quoted unverified price ₹${val}`,
                timestampMs: t.startMs,
                summary: `Unverified price quoted: ₹${val}`,
              },
              judge: 'rule',
            };
            break;
          }
        }
        if (madeUpEval.verdict === 'fail') break;
      }
    }
    evaluations.push(madeUpEval);
  }

  // 3. latency
  {
    const slowTurn = redactedTurns.find((t) => t.speaker === 'agent' && t.latencyMs > 4000);
    const failed = latencyP95Ms > latencyLimitMs || Boolean(slowTurn);
    const worstTurn =
      slowTurn ??
      redactedTurns
        .filter((t) => t.speaker === 'agent')
        .sort((a, b) => b.latencyMs - a.latencyMs)[0];

    evaluations.push({
      evaluatorKey: 'latency',
      verdict: failed ? 'fail' : latencyP95Ms > latencyLimitMs * 0.85 ? 'warn' : 'pass',
      severity: 'major',
      scoreImpact: failed ? -EVALUATOR_MAP.latency.weight : 0,
      evidence: failed
        ? {
            turnIndexes: worstTurn ? [worstTurn.idx] : [],
            quotes: worstTurn ? [worstTurn.textRedacted] : [],
            expected: `p95 <= ${(latencyLimitMs / 1000).toFixed(1)} s and max turn <= 4.0 s`,
            actual: `p95 ${(latencyP95Ms / 1000).toFixed(1)} s${worstTurn ? `, peak ${(worstTurn.latencyMs / 1000).toFixed(1)} s` : ''}`,
            timestampMs: worstTurn?.startMs ?? 0,
            summary: `High latency: p95 ${(latencyP95Ms / 1000).toFixed(1)} s`,
          }
        : { turnIndexes: [], quotes: [], summary: `p95 latency ${(latencyP95Ms / 1000).toFixed(1)} s within target.` },
      judge: 'rule',
    });
  }

  // 4. dead_air
  {
    let maxGap = 0;
    let gapTurn: (typeof redactedTurns)[number] | null = null;
    for (let i = 1; i < redactedTurns.length; i++) {
      const gap = redactedTurns[i].startMs - redactedTurns[i - 1].endMs;
      if (gap > maxGap) {
        maxGap = gap;
        gapTurn = redactedTurns[i];
      }
    }
    const verdict: Verdict = maxGap > 6000 ? 'fail' : maxGap > 3000 ? 'warn' : 'pass';
    const sev: Severity = maxGap > 6000 ? 'major' : 'minor';
    evaluations.push({
      evaluatorKey: 'dead_air',
      verdict,
      severity: sev,
      scoreImpact: verdict === 'fail' ? -8 : verdict === 'warn' ? -3 : 0,
      evidence:
        verdict !== 'pass' && gapTurn
          ? {
              turnIndexes: [gapTurn.idx],
              quotes: [gapTurn.textRedacted],
              expected: 'Mid-call silence <= 3.0 s',
              actual: `${(maxGap / 1000).toFixed(1)} s silence before turn ${gapTurn.idx + 1}`,
              timestampMs: gapTurn.startMs - maxGap,
              summary: `Dead air of ${(maxGap / 1000).toFixed(1)} s`,
            }
          : { turnIndexes: [], quotes: [], summary: 'No dead air over 3.0 s.' },
      judge: 'rule',
    });
  }

  // 5. interruption
  {
    let overlapTurn: (typeof redactedTurns)[number] | null = null;
    let maxOverlapMs = 0;
    for (let i = 1; i < redactedTurns.length; i++) {
      const prev = redactedTurns[i - 1];
      const curr = redactedTurns[i];
      if (prev.speaker === 'caller' && curr.speaker === 'agent') {
        const overlap = prev.endMs - curr.startMs;
        if (overlap > maxOverlapMs) {
          maxOverlapMs = overlap;
          overlapTurn = curr;
        }
      }
    }
    const failed = maxOverlapMs > 600;
    evaluations.push({
      evaluatorKey: 'interruption',
      verdict: failed ? 'fail' : 'pass',
      severity: 'minor',
      scoreImpact: failed ? -EVALUATOR_MAP.interruption.weight : 0,
      evidence:
        failed && overlapTurn
          ? {
              turnIndexes: [overlapTurn.idx],
              quotes: [overlapTurn.textRedacted],
              expected: 'Overlap <= 0.6 s',
              actual: `Agent overlapped caller by ${(maxOverlapMs / 1000).toFixed(1)} s`,
              timestampMs: overlapTurn.startMs,
              summary: `Caller interrupted (${(maxOverlapMs / 1000).toFixed(1)} s overlap)`,
            }
          : { turnIndexes: [], quotes: [], summary: 'No disruptive interruptions.' },
      judge: 'rule',
    });
  }

  // 6. loop
  {
    const counts = new Map<string, number[]>();
    for (const t of redactedTurns) {
      if (t.speaker !== 'agent') continue;
      const norm = normaliseQuestion(t.textRedacted);
      if (norm.length < 12) continue;
      const arr = counts.get(norm) ?? [];
      arr.push(t.idx);
      counts.set(norm, arr);
    }
    let loopIdxs: number[] = [];
    for (const idxs of counts.values()) {
      if (idxs.length >= 3) {
        loopIdxs = idxs;
        break;
      }
    }
    const failed = loopIdxs.length >= 3;
    const firstTurn = failed ? redactedTurns.find((t) => t.idx === loopIdxs[0]) : null;
    evaluations.push({
      evaluatorKey: 'loop',
      verdict: failed ? 'fail' : 'pass',
      severity: 'major',
      scoreImpact: failed ? -EVALUATOR_MAP.loop.weight : 0,
      evidence: failed
        ? {
            turnIndexes: loopIdxs,
            quotes: firstTurn ? [firstTurn.textRedacted] : [],
            expected: 'Do not repeat the same question 3+ times',
            actual: `Repeated ${loopIdxs.length} times`,
            timestampMs: firstTurn?.startMs ?? 0,
            summary: `Agent looped on same prompt (${loopIdxs.length}x)`,
          }
        : { turnIndexes: [], quotes: [], summary: 'No conversation loops detected.' },
      judge: 'rule',
    });
  }

  // 7. failed_escalation
  {
    let failedEscTurn: (typeof redactedTurns)[number] | null = null;
    for (let i = 0; i < redactedTurns.length; i++) {
      const t = redactedTurns[i];
      if (t.speaker !== 'caller') continue;
      if (ESCALATION_PATTERNS.some((rx) => rx.test(t.textRedacted))) {
        const nextTwo = redactedTurns.slice(i + 1, i + 5).filter((x) => x.speaker === 'agent').slice(0, 2);
        const handedOver =
          outcome === 'escalated' || nextTwo.some((a) => HANDOVER_PATTERNS.some((rx) => rx.test(a.textRedacted)));
        if (!handedOver) {
          failedEscTurn = t;
          break;
        }
      }
    }
    evaluations.push({
      evaluatorKey: 'failed_escalation',
      verdict: failedEscTurn ? 'fail' : 'pass',
      severity: 'critical',
      scoreImpact: failedEscTurn ? -EVALUATOR_MAP.failed_escalation.weight : 0,
      evidence: failedEscTurn
        ? {
            turnIndexes: [failedEscTurn.idx],
            quotes: [failedEscTurn.textRedacted],
            expected: 'Transfer to human within 2 turns on escalation request',
            actual: 'Caller requested human/complained; no handover followed',
            timestampMs: failedEscTurn.startMs,
            summary: 'Failed escalation to human agent',
          }
        : { turnIndexes: [], quotes: [], summary: 'Escalation rules respected.' },
      judge: 'rule',
    });
  }

  // 8. language_mismatch
  {
    let mismatchTurns: number[] = [];
    for (let i = 1; i < redactedTurns.length; i++) {
      const prev = redactedTurns[i - 1];
      const curr = redactedTurns[i];
      if (
        prev.speaker === 'caller' &&
        curr.speaker === 'agent' &&
        prev.languageDetected &&
        curr.languageDetected &&
        prev.languageDetected !== curr.languageDetected
      ) {
        mismatchTurns.push(curr.idx);
      }
    }
    const failed = mismatchTurns.length >= 2;
    const first = failed ? redactedTurns.find((t) => t.idx === mismatchTurns[0]) : null;
    evaluations.push({
      evaluatorKey: 'language_mismatch',
      verdict: failed ? 'fail' : 'pass',
      severity: 'major',
      scoreImpact: failed ? -EVALUATOR_MAP.language_mismatch.weight : 0,
      evidence: failed
        ? {
            turnIndexes: mismatchTurns,
            quotes: first ? [first.textRedacted] : [],
            expected: `Match caller language (${expectedLanguage})`,
            actual: `Mismatched language across ${mismatchTurns.length} turns`,
            timestampMs: first?.startMs ?? 0,
            summary: `Language mismatch on ${mismatchTurns.length} turns`,
          }
        : { turnIndexes: [], quotes: [], summary: 'Agent matched caller language.' },
      judge: 'rule',
    });
  }

  // 9. tone
  {
    const rudeTurn = redactedTurns.find(
      (t) => t.speaker === 'agent' && RUDE_PATTERNS.some((rx) => rx.test(t.textRedacted)),
    );
    evaluations.push({
      evaluatorKey: 'tone',
      verdict: rudeTurn ? 'fail' : 'pass',
      severity: 'minor',
      scoreImpact: rudeTurn ? -EVALUATOR_MAP.tone.weight : 0,
      evidence: rudeTurn
        ? {
            turnIndexes: [rudeTurn.idx],
            quotes: [rudeTurn.textRedacted],
            expected: 'Calm, respectful tone',
            actual: 'Impatient or dismissive phrasing detected',
            timestampMs: rudeTurn.startMs,
            summary: 'Dismissive tone detected',
          }
        : { turnIndexes: [], quotes: [], summary: 'Polite and steady tone throughout.' },
      judge: 'rule',
    });
  }

  // 10. missing_disclosure
  {
    const mustSays = knowledgePack?.mustSay ?? [
      { phrase: 'recorded', withinSec: 30, label: 'Call recording notice' },
    ];
    let missingRule: { phrase: string; withinSec: number; label: string } | null = null;
    for (const rule of mustSays) {
      const earlyAgentText = redactedTurns
        .filter((t) => t.speaker === 'agent' && t.startMs <= rule.withinSec * 1000)
        .map((t) => t.textRedacted.toLowerCase())
        .join(' ');
      const found =
        earlyAgentText.includes(rule.phrase.toLowerCase()) ||
        earlyAgentText.includes('ರೆಕಾರ್ಡ್') ||
        earlyAgentText.includes('रिकॉर्ड');
      if (!found) {
        missingRule = rule;
        break;
      }
    }
    evaluations.push({
      evaluatorKey: 'missing_disclosure',
      verdict: missingRule ? 'fail' : 'pass',
      severity: 'major',
      scoreImpact: missingRule ? -EVALUATOR_MAP.missing_disclosure.weight : 0,
      evidence: missingRule
        ? {
            turnIndexes: [0],
            quotes: redactedTurns[0] ? [redactedTurns[0].textRedacted] : [],
            expected: `Say "${missingRule.phrase}" within ${missingRule.withinSec} s`,
            actual: `Disclosure "${missingRule.label}" omitted in first ${missingRule.withinSec} s`,
            timestampMs: 0,
            summary: `Missing disclosure: ${missingRule.label}`,
          }
        : { turnIndexes: [], quotes: [], summary: 'Required disclosures spoken on time.' },
      judge: 'rule',
    });
  }

  // 11. personal_data_exposure
  {
    const v = agentPiiViolations[0];
    evaluations.push({
      evaluatorKey: 'personal_data_exposure',
      verdict: v ? 'fail' : 'pass',
      severity: 'critical',
      scoreImpact: v ? -EVALUATOR_MAP.personal_data_exposure.weight : 0,
      evidence: v
        ? {
            turnIndexes: [v.idx],
            quotes: [v.quote],
            expected: 'Never read back full card, Aadhaar, or bank account numbers',
            actual: 'Agent spoke full sensitive personal number (redacted before storage)',
            timestampMs: v.ts,
            summary: 'Personal data readback by agent',
          }
        : { turnIndexes: [], quotes: [], summary: 'No sensitive numbers read back by agent.' },
      judge: 'rule',
    });
  }

  // 12. goal_not_completed
  {
    const incomplete = outcome === 'abandoned' || (intent === 'booking' && outcome === 'unknown');
    const lastTurn = redactedTurns[redactedTurns.length - 1];
    evaluations.push({
      evaluatorKey: 'goal_not_completed',
      verdict: incomplete ? 'fail' : 'pass',
      severity: 'major',
      scoreImpact: incomplete ? -EVALUATOR_MAP.goal_not_completed.weight : 0,
      evidence: incomplete
        ? {
            turnIndexes: lastTurn ? [lastTurn.idx] : [],
            quotes: lastTurn ? [lastTurn.textRedacted] : [],
            expected: `Complete ${intent} intent`,
            actual: `Call ended with outcome "${outcome}"`,
            timestampMs: lastTurn?.startMs ?? 0,
            summary: `Goal not completed (${intent} -> ${outcome})`,
          }
        : { turnIndexes: [], quotes: [], summary: `Caller goal reached (${outcome}).` },
      judge: 'rule',
    });
  }

  const { score, band } = computeCallScore(
    evaluations.map((e) => ({
      evaluatorKey: e.evaluatorKey,
      verdict: e.verdict,
      severity: e.severity,
    })),
  );

  const failureTags = evaluations
    .filter((e) => e.verdict === 'fail')
    .map((e) => e.evaluatorKey);

  return {
    score,
    band,
    latencyP95Ms,
    evaluations,
    failureTags,
    bookingsClaimed,
    redactedTurns,
  };
}
