/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import crypto from 'node:crypto';
import type { RawTurnInput } from './evaluators';

export function signWebhookPayload(rawBody: string, secret: string, timestampSec: number): string {
  const payload = `${timestampSec}.${rawBody}`;
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyWebhookSignature(params: {
  rawBody: string;
  signatureHeader?: string;
  timestampHeader?: string;
  secrets: string[];
  nowSec?: number;
  maxSkewSec?: number;
}): { ok: boolean; error?: string } {
  const { rawBody, signatureHeader, timestampHeader, secrets } = params;
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const maxSkewSec = params.maxSkewSec ?? 300; // 5 minutes

  if (!signatureHeader || !timestampHeader) {
    return { ok: false, error: 'Missing X-Kivi-Signature or X-Kivi-Timestamp header' };
  }

  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > maxSkewSec) {
    return { ok: false, error: 'Webhook timestamp skew exceeds 5 minutes' };
  }

  const provided = signatureHeader.replace(/^sha256=/i, '').trim();
  if (!/^[0-9a-f]{64}$/i.test(provided)) {
    return { ok: false, error: 'Invalid signature format' };
  }

  const providedBuf = Buffer.from(provided, 'hex');
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = signWebhookPayload(rawBody, secret, ts);
    const expectedBuf = Buffer.from(expected, 'hex');
    if (
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return { ok: true };
    }
  }

  return { ok: false, error: 'Invalid HMAC-SHA256 webhook signature' };
}

export function isSafeRecordingUrl(rawUrl: string): { ok: boolean; reason?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, reason: 'Only http/https recording URLs are allowed' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return { ok: false, reason: 'Blocked private, loopback, or link-local address (SSRF protection)' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Malformed recording URL' };
  }
}

export interface NormalizedWebhookCall {
  externalId: string;
  startedAt: Date;
  durationMs: number;
  callerPhone: string;
  language: string;
  consent: boolean;
  outcome: 'booked' | 'resolved' | 'escalated' | 'abandoned' | 'unknown';
  intent: string;
  recordingUrl?: string;
  turns: RawTurnInput[];
}

export function normalizeWebhookPayload(body: Record<string, any>): NormalizedWebhookCall {
  // Support Generic Kivi schema plus Vapi, Retell, Twilio, Exotel payload shapes
  const externalId = String(
    body.call_id ?? body.callId ?? body.id ?? body.CallSid ?? `wh_${Date.now()}`,
  );
  const startedAt = body.started_at
    ? new Date(body.started_at)
    : body.startedAt
      ? new Date(body.startedAt)
      : new Date();
  const callerPhone = String(
    body.caller ?? body.customer?.number ?? body.From ?? '+91 90000 00000',
  );
  const language = String(body.language ?? 'en').slice(0, 8);
  const consent = body.consent !== false;
  const outcome = (['booked', 'resolved', 'escalated', 'abandoned', 'unknown'].includes(body.outcome)
    ? body.outcome
    : 'resolved') as NormalizedWebhookCall['outcome'];
  const intent = String(body.intent ?? 'booking');
  const recordingUrl = body.recording_url ?? body.recordingUrl ?? body.RecordingUrl;

  const rawTurns: any[] = Array.isArray(body.turns)
    ? body.turns
    : Array.isArray(body.transcript)
      ? body.transcript
      : [];

  const turns: RawTurnInput[] = rawTurns.map((t, idx) => ({
    idx,
    speaker: t.speaker === 'caller' || t.role === 'user' ? 'caller' : 'agent',
    startMs: Number(t.start_ms ?? t.startMs ?? idx * 4200),
    endMs: Number(t.end_ms ?? t.endMs ?? idx * 4200 + 3400),
    text: String(t.text ?? t.content ?? ''),
    confidence: Number(t.confidence ?? 0.94),
    languageDetected: String(t.language ?? language),
  }));

  const durationMs =
    Number(body.duration_ms ?? body.durationMs) ||
    (turns.length > 0 ? turns[turns.length - 1].endMs + 800 : 12000);

  return {
    externalId,
    startedAt,
    durationMs,
    callerPhone,
    language,
    consent,
    outcome,
    intent,
    recordingUrl,
    turns,
  };
}
