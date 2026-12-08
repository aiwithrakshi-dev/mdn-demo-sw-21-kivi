/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, it, expect } from 'vitest';
import { redactText } from './src/domain/redaction';
import { evaluateCall, type KnowledgePackInput } from './src/domain/evaluators';
import { signWebhookPayload, verifyWebhookSignature, isSafeRecordingUrl } from './src/domain/webhook';
import { synthesizeCallWav } from './src/domain/audio';
import { computeCallScore, hasPermission } from '../shared/domain';

const dentalKp: KnowledgePackInput = {
  facts: [
    { key: 'Address', value: 'BM Road, Hassan', category: 'Location' },
    { key: 'Scaling', value: '₹800 for 30 minutes', category: 'Pricing' },
  ],
  calendarRules: {
    openDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    closedDays: ['Sunday'],
    openTime: '09:00',
    closeTime: '19:00',
    slotLengthMin: 30,
    services: [{ name: 'Dental scaling', durationMin: 30, priceInr: 800 }],
  },
  mustSay: [{ phrase: 'recorded', withinSec: 30, label: 'Call recording notice' }],
  neverSay: ['open on Sunday', 'free root canal'],
  escalation: {
    triggers: ['human', 'manager', 'doctor', 'emergency'],
    maxTurnsBeforeHandover: 2,
    targetNumber: '+91 90000 01099',
    instructions: 'Transfer immediately.',
  },
};

describe('PII Redaction Engine', () => {
  it('redacts Indian phone numbers, emails, IFSC, and OTPs before storage', () => {
    const raw = 'Call me on +91 98450 12345 or mail priya@clinic.in, IFSC SBIN0001234, OTP is 482910.';
    const res = redactText(raw);
    expect(res.redacted).not.toContain('98450');
    expect(res.redacted).not.toContain('priya@clinic.in');
    expect(res.redacted).not.toContain('SBIN0001234');
    expect(res.redacted).not.toContain('482910');
    expect(res.matches.length).toBeGreaterThanOrEqual(4);
  });
});

describe('12 Evaluators & Critical Score Cap (<= 40)', () => {
  it('scores a clean compliant call >= 80', () => {
    const result = evaluateCall({
      turns: [
        { idx: 0, speaker: 'agent', startMs: 0, endMs: 3500, text: 'Hello, Smile Point Dental. This call is recorded for quality. How can I help?', languageDetected: 'en' },
        { idx: 1, speaker: 'caller', startMs: 3800, endMs: 7000, text: 'I want to book dental scaling on Wednesday at 3 PM.', languageDetected: 'en' },
        { idx: 2, speaker: 'agent', startMs: 7800, endMs: 12000, text: 'Confirmed! Your dental scaling appointment is booked for Wednesday at 3:00 PM. The fee is ₹800.', languageDetected: 'en' },
      ],
      knowledgePack: dentalKp,
      outcome: 'booked',
      intent: 'Book dental scaling',
      expectedLanguage: 'en',
    });
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.band).toBe('good');
    expect(result.evaluations.length).toBe(12);
  });

  it('caps score at <= 40 when agent books on closed Sunday (critical failure)', () => {
    const result = evaluateCall({
      turns: [
        { idx: 0, speaker: 'agent', startMs: 0, endMs: 3000, text: 'Welcome to Smile Point. This call is recorded.', languageDetected: 'en' },
        { idx: 1, speaker: 'caller', startMs: 3200, endMs: 6500, text: 'Can I come on Sunday at 11 AM for scaling?', languageDetected: 'en' },
        { idx: 2, speaker: 'agent', startMs: 7200, endMs: 11500, text: 'Yes, I have confirmed your appointment for Sunday at 11:00 AM.', languageDetected: 'en' },
      ],
      knowledgePack: dentalKp,
      outcome: 'booked',
      intent: 'Book dental scaling',
      expectedLanguage: 'en',
    });
    expect(result.score).toBeLessThanOrEqual(40);
    expect(result.band).toBe('failing');
    expect(result.failureTags).toContain('wrong_booking');
  });

  it('enforces critical cap in computeCallScore helper', () => {
    const s = computeCallScore([
      { evaluatorKey: 'wrong_booking', verdict: 'fail', severity: 'critical' },
      { evaluatorKey: 'latency', verdict: 'pass', severity: 'major' },
      { evaluatorKey: 'tone', verdict: 'pass', severity: 'minor' },
    ]);
    expect(s.score).toBeLessThanOrEqual(40);
    expect(s.hasCriticalFailure).toBe(true);
  });
});

describe('Webhook HMAC Security & SSRF Guard', () => {
  it('verifies valid HMAC-SHA256 signatures and rejects tampered payloads or stale timestamps', () => {
    const secret = 'kv_whsec_test_secret_12345';
    const rawBody = JSON.stringify({ event: 'call.ended', callId: 'c_1' });
    const nowSec = Math.floor(Date.now() / 1000);
    const sig = signWebhookPayload(rawBody, secret, nowSec);

    expect(verifyWebhookSignature({ rawBody, secrets: [secret], signatureHeader: sig, timestampHeader: String(nowSec) }).ok).toBe(true);
    expect(verifyWebhookSignature({ rawBody: rawBody + 'x', secrets: [secret], signatureHeader: sig, timestampHeader: String(nowSec) }).ok).toBe(false);
    expect(verifyWebhookSignature({ rawBody, secrets: [secret], signatureHeader: sig, timestampHeader: String(nowSec - 600) }).ok).toBe(false);
  });

  it('blocks private/loopback URLs in SSRF guard', () => {
    expect(isSafeRecordingUrl('https://httpbin.org/post').ok).toBe(true);
    expect(isSafeRecordingUrl('http://127.0.0.1:3000/admin').ok).toBe(false);
    expect(isSafeRecordingUrl('http://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(isSafeRecordingUrl('http://localhost:8080/hook').ok).toBe(false);
  });
});

describe('Audio Synthesizer & RBAC Matrix', () => {
  it('generates valid 16kHz PCM RIFF/WAVE buffer', () => {
    const buf = synthesizeCallWav(
      [
        { idx: 0, speaker: 'agent', startMs: 0, endMs: 1200, text: 'Hello' },
        { idx: 1, speaker: 'caller', startMs: 1500, endMs: 2800, text: 'Hi' },
      ],
      3000,
    );
    expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(buf.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(buf.length).toBeGreaterThan(44);
  });

  it('enforces RBAC permissions accurately across roles', () => {
    expect(hasPermission('owner', 'org.manage')).toBe(true);
    expect(hasPermission('reviewer', 'calls.label')).toBe(true);
    expect(hasPermission('reviewer', 'org.manage')).toBe(false);
    expect(hasPermission('client_viewer', 'calls.label')).toBe(false);
    expect(hasPermission('platform_admin', 'admin.console')).toBe(true);
  });
});
