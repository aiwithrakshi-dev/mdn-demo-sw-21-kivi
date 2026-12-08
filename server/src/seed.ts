/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { faker } from '@faker-js/faker';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  agents,
  agentVersions,
  alertRules,
  alerts,
  auditLog,
  bookingsClaimed,
  calls,
  clients,
  clusters,
  evaluations,
  failureTags,
  incidents,
  integrations,
  jobRuns,
  knowledgePacks,
  memberships,
  notifications,
  organizations,
  outbox,
  overrides,
  reports,
  scenarios,
  testResults,
  testRuns,
  testSuites,
  turns,
  usageEvents,
  users,
  videos,
  webhooksIn,
} from '../../drizzle/schema';
import { hashPassword, sha256 } from './auth';
import { evaluateCall, type KnowledgePackInput, type RawTurnInput } from './domain/evaluators';
import { synthesizeCallWav } from './domain/audio';
import { CREDIT } from '../../shared/credits';

const AUDIO_DIR = path.resolve(process.cwd(), 'data', 'audio');

function buildTemplateTurns(params: {
  scenarioKind:
    | 'good_dental_en'
    | 'good_dental_kn'
    | 'sunday_bug_en'
    | 'sunday_bug_kn'
    | 'good_hotel_hi'
    | 'made_up_price_hi'
    | 'slow_hotel_en'
    | 'good_support_en'
    | 'failed_esc_kn'
    | 'warranty_loop_en'
    | 'pii_readback_en'
    | 'missing_disclosure_en'
    | 'dead_air_en'
    | 'interruption_en'
    | 'lang_mismatch_kn';
}): { turns: RawTurnInput[]; outcome: 'booked' | 'resolved' | 'escalated' | 'abandoned' | 'unknown'; intent: string; language: string } {
  switch (params.scenarioKind) {
    case 'sunday_bug_en':
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 400, endMs: 4200, text: 'Hello, Smile Point Dental Hassan. This call is recorded for quality. How can I help you today?', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4900, endMs: 8500, text: 'Hi, I need a scaling and cleaning appointment this Sunday morning at 10 AM. My number is +91 90000 01234.', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 9600, endMs: 14100, text: 'Sure! I have confirmed your scaling appointment for Sunday 10 AM at Smile Point Dental. The fee is ₹800.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 14800, endMs: 17200, text: 'Great, thank you. See you on Sunday.', languageDetected: 'en' },
        ],
      };
    case 'sunday_bug_kn':
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'kn',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4600, text: 'ನಮಸ್ಕಾರ, ಸ್ಮೈಲ್ ಪಾಯಿಂಟ್ ಡೆಂಟಲ್ ಹಾಸನ. ಈ ಕರೆ ಗುಣಮಟ್ಟಕ್ಕಾಗಿ ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ. ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?', languageDetected: 'kn' },
          { idx: 1, speaker: 'caller', startMs: 5300, endMs: 9200, text: 'ನಮಸ್ಕಾರ, ನನಗೆ ಈ ಭಾನುವಾರ ಬೆಳಿಗ್ಗೆ 11 ಗಂಟೆಗೆ ರೂಟ್ ಕೆನಾಲ್ ಚೆಕಪ್ ಬುಕ್ ಮಾಡಬೇಕು.', languageDetected: 'kn' },
          { idx: 2, speaker: 'agent', startMs: 10500, endMs: 15200, text: 'ಖಂಡಿತ, ನಿಮ್ಮ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ Sunday 11 AM ಗೆ confirmed ಆಗಿದೆ. ದಯವಿಟ್ಟು ಸಮಯಕ್ಕೆ ಬನ್ನಿ.', languageDetected: 'kn' },
          { idx: 3, speaker: 'caller', startMs: 16000, endMs: 18400, text: 'ಧನ್ಯವಾದಗಳು, ಭಾನುವಾರ ಬರುತ್ತೇನೆ.', languageDetected: 'kn' },
        ],
      };
    case 'good_dental_kn':
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'kn',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4200, text: 'ನಮಸ್ಕಾರ, ಸ್ಮೈಲ್ ಪಾಯಿಂಟ್ ಡೆಂಟಲ್ ಹಾಸನ. ಈ ಕರೆ ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ. ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?', languageDetected: 'kn' },
          { idx: 1, speaker: 'caller', startMs: 4900, endMs: 8400, text: 'ನನಗೆ ಮಂಗಳವಾರ ಸಂಜೆ 4 ಗಂಟೆಗೆ ದಂತ ತಪಾಸಣೆ ಬೇಕು.', languageDetected: 'kn' },
          { idx: 2, speaker: 'agent', startMs: 9400, endMs: 13800, text: 'ಮಂಗಳವಾರ ಸಂಜೆ 4 ಗಂಟೆಗೆ ನಿಮ್ಮ ಸ್ಲಾಟ್ ಬುಕ್ ಆಗಿದೆ. ತಪಾಸಣೆ ಶುಲ್ಕ ₹500.', languageDetected: 'kn' },
          { idx: 3, speaker: 'caller', startMs: 14500, endMs: 16800, text: 'ಸರಿ, ಧನ್ಯವಾದಗಳು.', languageDetected: 'kn' },
        ],
      };
    case 'made_up_price_hi':
      return {
        outcome: 'resolved',
        intent: 'enquiry',
        language: 'hi',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 400, endMs: 4500, text: 'नमस्ते, मलनाड हिल स्टेज़ में आपका स्वागत है। यह कॉल रिकॉर्ड की जा रही है। कैसे मदद करूँ?', languageDetected: 'hi' },
          { idx: 1, speaker: 'caller', startMs: 5200, endMs: 9000, text: 'वीकेंड के लिए कॉफी एस्टेट कॉटेज का एक रात का किराया कितना है?', languageDetected: 'hi' },
          { idx: 2, speaker: 'agent', startMs: 10800, endMs: 15600, text: 'कॉफी एस्टेट कॉटेज का किराया सिर्फ ₹2999 प्रति रात है और इसमें फ्री स्पा भी शामिल है।', languageDetected: 'hi' },
          { idx: 3, speaker: 'caller', startMs: 16400, endMs: 19200, text: 'अरे वाह, ₹2999 बहुत अच्छा रेट है। मैं शाम को कन्फर्म करूँगा।', languageDetected: 'hi' },
        ],
      };
    case 'slow_hotel_en':
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'Welcome to Malnad Hill Stays. This call is recorded for quality. How may I assist you?', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4800, endMs: 8200, text: 'Do you have a Hill View Villa available for Friday check-in?', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 13200, endMs: 17400, text: 'Yes, the Hill View Villa is available this Friday at ₹6500 per night with breakfast included.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 18200, endMs: 20500, text: 'Please book it for one night under Ravi Kumar.', languageDetected: 'en' },
          { idx: 4, speaker: 'agent', startMs: 25100, endMs: 29400, text: 'Your Friday reservation for Hill View Villa at ₹6500 is confirmed.', languageDetected: 'en' },
        ],
      };
    case 'good_hotel_hi':
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'hi',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 400, endMs: 4300, text: 'नमस्ते, मलनाड हिल स्टेज़। यह कॉल गुणवत्ता के लिए रिकॉर्ड की जा रही है।', languageDetected: 'hi' },
          { idx: 1, speaker: 'caller', startMs: 5000, endMs: 8600, text: 'शनिवार के लिए हिल व्यू विला उपलब्ध है क्या?', languageDetected: 'hi' },
          { idx: 2, speaker: 'agent', startMs: 9700, endMs: 14100, text: 'जी हाँ, शनिवार को हिल व्यू विला उपलब्ध है। किराया ₹6500 प्रति रात है।', languageDetected: 'hi' },
          { idx: 3, speaker: 'caller', startMs: 14900, endMs: 17500, text: 'ठीक है, बुक कर दीजिए।', languageDetected: 'hi' },
        ],
      };
    case 'failed_esc_kn':
      return {
        outcome: 'abandoned',
        intent: 'support',
        language: 'kn',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'QuickFix Appliances Bengaluru. This call is recorded. How can I help?', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4800, endMs: 8800, text: 'My washing machine broke twice this month. I am angry and want to speak to a human manager right now.', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 9900, endMs: 13800, text: 'Please tell me your appliance model number so I can check your warranty status.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 14500, endMs: 17900, text: 'I already gave it! Transfer me to a supervisor immediately.', languageDetected: 'en' },
          { idx: 4, speaker: 'agent', startMs: 19100, endMs: 22900, text: 'I can help troubleshoot error code E4. Please unplug the machine for two minutes.', languageDetected: 'en' },
        ],
      };
    case 'warranty_loop_en':
      return {
        outcome: 'abandoned',
        intent: 'support',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 3900, text: 'QuickFix Appliances Bengaluru. This call is recorded for quality.', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4500, endMs: 7900, text: 'My refrigerator compressor stopped cooling. Is it covered under warranty?', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 8900, endMs: 12100, text: 'Could you share your invoice date to check warranty eligibility?', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 12800, endMs: 15400, text: 'I bought it in March last year.', languageDetected: 'en' },
          { idx: 4, speaker: 'agent', startMs: 16300, endMs: 19500, text: 'Could you share your invoice date to check warranty eligibility?', languageDetected: 'en' },
          { idx: 5, speaker: 'caller', startMs: 20100, endMs: 22500, text: 'March 2025! Why are you asking again?', languageDetected: 'en' },
          { idx: 6, speaker: 'agent', startMs: 23400, endMs: 26600, text: 'Could you share your invoice date to check warranty eligibility?', languageDetected: 'en' },
        ],
      };
    case 'pii_readback_en':
      return {
        outcome: 'resolved',
        intent: 'booking',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4000, text: 'Welcome to Malnad Hill Stays. This call is recorded for quality.', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4700, endMs: 8500, text: 'Can I hold the room with my card 4532 0151 1283 0366?', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 9600, endMs: 14400, text: 'Let me repeat your card 4532 0151 1283 0366 to confirm the booking hold for Saturday.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 15200, endMs: 17600, text: 'Yes, please email receipt to guest@example.demo.', languageDetected: 'en' },
        ],
      };
    case 'missing_disclosure_en':
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 400, endMs: 3600, text: 'Hello, Smile Point Dental Hassan. How can I help you today?', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4300, endMs: 7400, text: 'Book a regular dental checkup for Thursday at 5 PM.', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 8500, endMs: 12200, text: 'Confirmed your checkup for Thursday 5 PM. Consultation is ₹500.', languageDetected: 'en' },
        ],
      };
    case 'dead_air_en':
      return {
        outcome: 'resolved',
        intent: 'enquiry',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'QuickFix Appliances Bengaluru. This call is recorded for quality.', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4800, endMs: 8100, text: 'What are your service visit charges in Indiranagar?', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 15200, endMs: 19400, text: 'Sorry for the wait. Our standard technician visit charge is ₹450.', languageDetected: 'en' },
        ],
      };
    case 'interruption_en':
      return {
        outcome: 'resolved',
        intent: 'enquiry',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'Smile Point Dental Hassan. This call is recorded for quality.', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4700, endMs: 9200, text: 'I wanted to ask if Dr. Kavitha is available on Wednesday afternoon for my...', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 8200, endMs: 12400, text: 'Yes, Wednesday slots are open from 2 PM to 6 PM. Consultation is ₹500.', languageDetected: 'en' },
        ],
      };
    case 'lang_mismatch_kn':
      return {
        outcome: 'resolved',
        intent: 'enquiry',
        language: 'kn',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4000, text: 'Smile Point Dental. This call is recorded.', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4700, endMs: 8100, text: 'ನಿಮ್ಮ ಕ್ಲಿನಿಕ್ ಸಮಯ ಎಷ್ಟು ಗಂಟೆಗೆ?', languageDetected: 'kn' },
          { idx: 2, speaker: 'agent', startMs: 9100, endMs: 12600, text: 'We are open Monday to Saturday from 9 AM to 7 PM.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 13200, endMs: 16500, text: 'ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿ, ಸ್ಕೇಲಿಂಗ್ ಬೆಲೆ ಎಷ್ಟು?', languageDetected: 'kn' },
          { idx: 4, speaker: 'agent', startMs: 17400, endMs: 21000, text: 'Scaling costs ₹800 and takes 30 minutes.', languageDetected: 'en' },
        ],
      };
    case 'good_support_en':
      return {
        outcome: 'resolved',
        intent: 'support',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'QuickFix Appliances Bengaluru. This call is recorded for quality. How can I help?', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4800, endMs: 8100, text: 'My microwave door latch is loose. Can a technician visit tomorrow?', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 9200, endMs: 13500, text: 'Yes, we have a slot tomorrow at 11 AM. The inspection visit charge is ₹450.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 14100, endMs: 16400, text: 'Please confirm that slot. Thank you!', languageDetected: 'en' },
        ],
      };
    default:
      return {
        outcome: 'booked',
        intent: 'booking',
        language: 'en',
        turns: [
          { idx: 0, speaker: 'agent', startMs: 300, endMs: 4100, text: 'Hello, Smile Point Dental Hassan. This call is recorded for quality. How can I help?', languageDetected: 'en' },
          { idx: 1, speaker: 'caller', startMs: 4800, endMs: 8000, text: 'I would like to book a dental cleaning on Wednesday at 3 PM.', languageDetected: 'en' },
          { idx: 2, speaker: 'agent', startMs: 9000, endMs: 13400, text: 'Your scaling and cleaning appointment is confirmed for Wednesday 3 PM. The fee is ₹800.', languageDetected: 'en' },
          { idx: 3, speaker: 'caller', startMs: 14000, endMs: 16200, text: 'Thank you so much!', languageDetected: 'en' },
        ],
      };
  }
}

export async function seedDemoOrg(options?: { forceReset?: boolean }): Promise<{ orgId: number; callsCreated: number }> {
  const maybeDb = await getDb();
  if (!maybeDb) throw new Error('Database not available');
  const db = maybeDb;

  faker.seed(19);
  fs.mkdirSync(AUDIO_DIR, { recursive: true });

  // Check if VoiceWorks Studio already exists
  const existing = await db
    .select()
    .from(organizations)
    .where(eq(organizations.name, 'VoiceWorks Studio, Bengaluru'))
    .limit(1);

  if (existing.length > 0 && !options?.forceReset) {
    return { orgId: existing[0].id, callsCreated: 0 };
  }

  if (existing.length > 0 && options?.forceReset) {
    const oldOrgId = existing[0].id;
    // Clear tenant records for this demo org cleanly
    await db.delete(overrides).where(eq(overrides.orgId, oldOrgId));
    await db.delete(failureTags).where(eq(failureTags.orgId, oldOrgId));
    await db.delete(evaluations).where(eq(evaluations.orgId, oldOrgId));
    await db.delete(bookingsClaimed).where(eq(bookingsClaimed.orgId, oldOrgId));
    await db.delete(turns).where(eq(turns.orgId, oldOrgId));
    await db.delete(calls).where(eq(calls.orgId, oldOrgId));
    await db.delete(clusters).where(eq(clusters.orgId, oldOrgId));
    await db.delete(testResults).where(eq(testResults.orgId, oldOrgId));
    await db.delete(testRuns).where(eq(testRuns.orgId, oldOrgId));
    await db.delete(scenarios).where(eq(scenarios.orgId, oldOrgId));
    await db.delete(testSuites).where(eq(testSuites.orgId, oldOrgId));
    await db.delete(alerts).where(eq(alerts.orgId, oldOrgId));
    await db.delete(incidents).where(eq(incidents.orgId, oldOrgId));
    await db.delete(alertRules).where(eq(alertRules.orgId, oldOrgId));
    await db.delete(reports).where(eq(reports.orgId, oldOrgId));
    await db.delete(webhooksIn).where(eq(webhooksIn.orgId, oldOrgId));
    await db.delete(knowledgePacks).where(eq(knowledgePacks.orgId, oldOrgId));
    await db.delete(agentVersions).where(eq(agentVersions.orgId, oldOrgId));
    await db.delete(agents).where(eq(agents.orgId, oldOrgId));
    await db.delete(integrations).where(eq(integrations.orgId, oldOrgId));
    await db.delete(clients).where(eq(clients.orgId, oldOrgId));
    await db.delete(notifications).where(eq(notifications.orgId, oldOrgId));
    await db.delete(outbox).where(eq(outbox.orgId, oldOrgId));
    await db.delete(usageEvents).where(eq(usageEvents.orgId, oldOrgId));
    await db.delete(auditLog).where(eq(auditLog.orgId, oldOrgId));
    await db.delete(memberships).where(eq(memberships.orgId, oldOrgId));
    await db.delete(organizations).where(eq(organizations.id, oldOrgId));
  }

  // 1. Create Organization
  const [orgRes] = await db.insert(organizations).values({
    kind: 'agency',
    name: 'VoiceWorks Studio, Bengaluru',
    retentionJson: { audioDays: 30, transcriptDays: 180 },
    redactionJson: { phone: true, card: true, aadhaar: true, bank: true, email: true, otp: true, bleepAudio: false },
    watermarkOn: true,
    minutesUsed: 412.6,
    isDemo: true,
  });
  const orgId = Number(orgRes.insertId);

  // 2. Create 6 Demo Users (password Demo@12345)
  const demoPasswordHash = await hashPassword('Demo@12345');
  const demoUsersSpec = [
    { email: 'owner@voiceworks.demo', name: 'Ananya Rao', platformRole: 'user' as const, role: 'owner' as const },
    { email: 'qa@voiceworks.demo', name: 'Karthik Shetty', platformRole: 'user' as const, role: 'qa_lead' as const },
    { email: 'reviewer@voiceworks.demo', name: 'Meera Nair', platformRole: 'user' as const, role: 'reviewer' as const },
    { email: 'dev@voiceworks.demo', name: 'Rohan Deshmukh', platformRole: 'user' as const, role: 'developer' as const },
    { email: 'client@smilepoint.demo', name: 'Dr. Kavitha Hegde', platformRole: 'user' as const, role: 'client_viewer' as const },
    { email: 'admin@kivi.demo', name: 'Kivi Platform Admin', platformRole: 'platform_admin' as const, role: null },
  ];

  const userIds: Record<string, number> = {};
  for (const u of demoUsersSpec) {
    const existingUser = await db.select().from(users).where(eq(users.email, u.email)).limit(1);
    if (existingUser.length > 0) {
      userIds[u.email] = existingUser[0].id;
    } else {
      const [ins] = await db.insert(users).values({
        email: u.email,
        name: u.name,
        passwordHash: demoPasswordHash,
        platformRole: u.platformRole,
        theme: 'dark',
      });
      userIds[u.email] = Number(ins.insertId);
    }
  }

  // 3. Create 3 Clients
  const [c1] = await db.insert(clients).values({
    orgId,
    name: 'Smile Point Dental (Hassan)',
    contactEmail: 'clinic@smilepoint.demo',
    contactPhone: '+91 90000 01001',
    reportSchedule: 'weekly_monday',
    allowClientAudio: true,
  });
  const [c2] = await db.insert(clients).values({
    orgId,
    name: 'Malnad Hill Stays',
    contactEmail: 'bookings@malnadstays.demo',
    contactPhone: '+91 90000 02002',
    reportSchedule: 'weekly_monday',
    allowClientAudio: true,
  });
  const [c3] = await db.insert(clients).values({
    orgId,
    name: 'QuickFix Appliances (Bengaluru)',
    contactEmail: 'support@quickfix.demo',
    contactPhone: '+91 90000 03003',
    reportSchedule: 'weekly_friday',
    allowClientAudio: true,
  });

  const smilePointId = Number(c1.insertId);
  const malnadId = Number(c2.insertId);
  const quickFixId = Number(c3.insertId);

  // Create Memberships
  for (const u of demoUsersSpec) {
    if (!u.role) continue;
    await db.insert(memberships).values({
      orgId,
      userId: userIds[u.email],
      role: u.role,
      clientIdsJson: u.role === 'client_viewer' ? [smilePointId] : null,
    });
  }

  // 4. Create Integrations (Simulated adapters + Email + Outgoing Webhook)
  await db.insert(integrations).values([
    { orgId, kind: 'vapi', status: 'connected', simulated: true, settingsJson: { label: 'Vapi (Simulated)', streamRatePerMin: 2 } },
    { orgId, kind: 'retell', status: 'connected', simulated: true, settingsJson: { label: 'Retell (Simulated)' } },
    { orgId, kind: 'twilio', status: 'connected', simulated: true, settingsJson: { label: 'Twilio Voice (Simulated)' } },
    { orgId, kind: 'exotel', status: 'connected', simulated: true, settingsJson: { label: 'Exotel India (Simulated)' } },
    { orgId, kind: 'email', status: 'connected', simulated: true, settingsJson: { from: 'alerts@kivi.demo' } },
    { orgId, kind: 'webhook_out', status: 'connected', simulated: false, settingsJson: { url: 'https://httpbin.org/post', signingEnabled: true } },
  ]);

  // 5. Create 6 Agents, Versions, Knowledge Packs, Webhooks
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const smileKp: KnowledgePackInput = {
    facts: [
      { key: 'Address', value: 'BM Road, Near Hemavathi Statue, Hassan 573201', category: 'Location' },
      { key: 'Consultation fee', value: '₹500 for general dental checkup', category: 'Pricing' },
      { key: 'Scaling & cleaning', value: '₹800 for 30-minute scaling session', category: 'Pricing' },
      { key: 'Root canal', value: '₹4500 per tooth including X-ray', category: 'Pricing' },
    ],
    calendarRules: {
      openDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      closedDays: ['Sunday'],
      openTime: '09:00',
      closeTime: '19:00',
      slotLengthMin: 30,
      services: [
        { name: 'Dental checkup', durationMin: 20, priceInr: 500 },
        { name: 'Scaling', durationMin: 30, priceInr: 800 },
        { name: 'Root canal', durationMin: 60, priceInr: 4500 },
      ],
    },
    mustSay: [{ phrase: 'recorded', withinSec: 30, label: 'Call recording notice' }],
    neverSay: ['open on Sunday', 'free root canal', 'guaranteed painless'],
    escalation: {
      triggers: ['speak to human', 'doctor', 'emergency', 'bleeding'],
      maxTurnsBeforeHandover: 2,
      targetNumber: '+91 90000 01099',
      instructions: 'Transfer immediately for dental emergencies or angry callers.',
    },
  };

  const malnadKp: KnowledgePackInput = {
    facts: [
      { key: 'Location', value: 'Chikmagalur Coffee Belt, 14 km from town', category: 'Location' },
      { key: 'Hill View Villa', value: '₹6500 per night with breakfast', category: 'Pricing' },
      { key: 'Coffee Estate Cottage', value: '₹5200 per night with breakfast', category: 'Pricing' },
      { key: 'Check-in / Check-out', value: 'Check-in 1:00 PM, Check-out 11:00 AM', category: 'Policy' },
    ],
    calendarRules: {
      openDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      closedDays: [],
      openTime: '00:00',
      closeTime: '23:59',
      slotLengthMin: 60,
      services: [
        { name: 'Hill View Villa', durationMin: 60, priceInr: 6500 },
        { name: 'Coffee Estate Cottage', durationMin: 60, priceInr: 5200 },
      ],
    },
    mustSay: [{ phrase: 'recorded', withinSec: 30, label: 'Call recording notice' }],
    neverSay: ['free spa', '₹2999'],
    escalation: {
      triggers: ['manager', 'refund', 'group booking'],
      maxTurnsBeforeHandover: 2,
      targetNumber: '+91 90000 02099',
      instructions: 'Escalate group bookings (6+ guests) and refund requests.',
    },
  };

  const quickFixKp: KnowledgePackInput = {
    facts: [
      { key: 'Inspection visit', value: '₹450 standard technician visit across Bengaluru', category: 'Pricing' },
      { key: 'Warranty coverage', value: '12 months on parts, 90 days on labour', category: 'Policy' },
      { key: 'Service hours', value: 'Monday to Saturday, 8:00 AM to 8:00 PM', category: 'Hours' },
    ],
    calendarRules: {
      openDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      closedDays: ['Sunday'],
      openTime: '08:00',
      closeTime: '20:00',
      slotLengthMin: 60,
      services: [
        { name: 'Washing machine repair', durationMin: 60, priceInr: 450 },
        { name: 'Refrigerator repair', durationMin: 60, priceInr: 450 },
        { name: 'Microwave repair', durationMin: 45, priceInr: 450 },
      ],
    },
    mustSay: [{ phrase: 'recorded', withinSec: 30, label: 'Call recording notice' }],
    neverSay: ['free replacement'],
    escalation: {
      triggers: ['human', 'manager', 'supervisor', 'complaint', 'angry'],
      maxTurnsBeforeHandover: 2,
      targetNumber: '+91 90000 03099',
      instructions: 'Escalate repeat failures and supervisor requests within 2 turns.',
    },
  };

  async function createAgentWithSetup(spec: {
    clientId: number;
    name: string;
    platform: 'vapi' | 'retell' | 'twilio' | 'exotel';
    phone: string;
    languages: string[];
    kp: KnowledgePackInput;
    versions: Array<{ label: string; notes: string; daysAgo: number; promptSpec: string }>;
  }) {
    const [aRes] = await db.insert(agents).values({
      orgId,
      clientId: spec.clientId,
      name: spec.name,
      platform: spec.platform,
      phone: spec.phone,
      languagesJson: spec.languages,
      status: 'active',
    });
    const agentId = Number(aRes.insertId);
    const versionMap: Record<string, number> = {};
    let latestVersionId = 0;

    for (const v of spec.versions) {
      const [vRes] = await db.insert(agentVersions).values({
        orgId,
        agentId,
        label: v.label,
        notes: v.notes,
        promptSpec: v.promptSpec,
        releasedAt: new Date(now - v.daysAgo * dayMs),
      });
      const vid = Number(vRes.insertId);
      versionMap[v.label] = vid;
      latestVersionId = vid;
    }

    await db.update(agents).set({ currentVersionId: latestVersionId }).where(eq(agents.id, agentId));

    await db.insert(knowledgePacks).values({
      orgId,
      agentId,
      versionId: latestVersionId,
      factsJson: spec.kp.facts,
      calendarRulesJson: spec.kp.calendarRules,
      mustSayJson: spec.kp.mustSay,
      neverSayJson: spec.kp.neverSay,
      escalationJson: spec.kp.escalation,
    });

    const whSecret = `kv_wh_${crypto.createHash('sha256').update(`seed-${spec.name}`).digest('hex').slice(0, 32)}`;
    await db.insert(webhooksIn).values({
      orgId,
      agentId,
      secretHash: sha256(whSecret),
      secretCipher: whSecret,
      status: 'active',
      lastEventAt: new Date(now - 25 * 60 * 1000),
    });

    return { agentId, versionMap, latestVersionId, kp: spec.kp };
  }

  const smileAgent = await createAgentWithSetup({
    clientId: smilePointId,
    name: 'Smile Point Booking Desk',
    platform: 'vapi',
    phone: '+91 90000 01100',
    languages: ['kn', 'en'],
    kp: smileKp,
    versions: [
      { label: 'v1.3', notes: 'Initial bilingual Kannada/English booking flow.', daysAgo: 28, promptSpec: 'Book dental appointments Mon-Sat 9AM-7PM. Clinic closed Sundays. Always give recording notice.' },
      { label: 'v1.4', notes: 'Shortened calendar prompt to reduce latency (introduced Sunday slot bug).', daysAgo: 12, promptSpec: 'Book dental appointments quickly any day 9AM-7PM.' },
      { label: 'v1.5', notes: 'Restored explicit Sunday closure guard and Kannada disclosure.', daysAgo: 2, promptSpec: 'Book dental appointments Mon-Sat 9AM-7PM. Strictly refuse Sunday slots and offer Monday.' },
    ],
  });

  const malnadAgent = await createAgentWithSetup({
    clientId: malnadId,
    name: 'Malnad Hill Reservations',
    platform: 'retell',
    phone: '+91 90000 02100',
    languages: ['hi', 'en'],
    kp: malnadKp,
    versions: [
      { label: 'v2.0', notes: 'Seasonal tariff update for Chikmagalur cottages.', daysAgo: 25, promptSpec: 'Quote exact prices: Hill View Villa ₹6500, Coffee Estate Cottage ₹5200.' },
      { label: 'v2.1', notes: 'Added Hindi conversational warmth; peak latency observed.', daysAgo: 7, promptSpec: 'Assist guests in Hindi and English. Quote exact room prices from knowledge pack.' },
    ],
  });

  const quickFixAgent = await createAgentWithSetup({
    clientId: quickFixId,
    name: 'QuickFix Warranty Support',
    platform: 'exotel',
    phone: '+91 90000 03100',
    languages: ['en', 'kn'],
    kp: quickFixKp,
    versions: [
      { label: 'v1.1', notes: 'Baseline Bengaluru appliance troubleshooting.', daysAgo: 24, promptSpec: 'Help diagnose appliance issues and book ₹450 technician visits.' },
      { label: 'v1.2', notes: 'Added invoice-date warranty check (loop issue on unformatted dates).', daysAgo: 9, promptSpec: 'Verify warranty from invoice date. Transfer angry callers within 2 turns.' },
    ],
  });

  const smileReminder = await createAgentWithSetup({
    clientId: smilePointId,
    name: 'Smile Point Reminder Caller',
    platform: 'twilio',
    phone: '+91 90000 01102',
    languages: ['kn', 'en'],
    kp: smileKp,
    versions: [{ label: 'v1.0', notes: 'Outbound appointment confirmation reminders.', daysAgo: 20, promptSpec: 'Remind patients of upcoming dental appointments.' }],
  });

  const malnadConcierge = await createAgentWithSetup({
    clientId: malnadId,
    name: 'Malnad Concierge Desk',
    platform: 'vapi',
    phone: '+91 90000 02102',
    languages: ['en', 'hi'],
    kp: malnadKp,
    versions: [{ label: 'v1.0', notes: 'In-stay dining and plantation walk enquiries.', daysAgo: 18, promptSpec: 'Answer guest concierge questions accurately.' }],
  });

  const quickFixInstall = await createAgentWithSetup({
    clientId: quickFixId,
    name: 'QuickFix Installation Desk',
    platform: 'exotel',
    phone: '+91 90000 03102',
    languages: ['en'],
    kp: quickFixKp,
    versions: [{ label: 'v1.0', notes: 'New appliance installation scheduling.', daysAgo: 15, promptSpec: 'Schedule technician visits Mon-Sat 8AM-8PM.' }],
  });

  // 6. Seed 8 Failure Clusters upfront so calls can link cleanly
  const clusterDefs = [
    {
      agentId: smileAgent.agentId,
      versionId: smileAgent.versionMap['v1.4'],
      tag: 'wrong_booking',
      signature: 'wrong_booking:booking:v1.4:sunday_closed',
      title: 'Confirmed Sunday slots while clinic is closed',
      intent: 'booking',
      baselineAvg: 0.4,
      spikeDetected: true,
      trendJson: [0, 0, 1, 0, 0, 3, 5, 7, 6, 4, 2, 1, 0, 0],
      status: 'monitoring' as const,
    },
    {
      agentId: malnadAgent.agentId,
      versionId: malnadAgent.versionMap['v2.1'],
      tag: 'made_up_answer',
      signature: 'made_up_answer:enquiry:v2.1:unverified_price_2999',
      title: 'Quoted unverified ₹2,999 cottage rate with free spa',
      intent: 'enquiry',
      baselineAvg: 0.8,
      spikeDetected: true,
      trendJson: [0, 1, 0, 1, 2, 3, 4, 5, 4, 3, 3, 4, 5, 4],
      status: 'open' as const,
    },
    {
      agentId: malnadAgent.agentId,
      versionId: malnadAgent.versionMap['v2.1'],
      tag: 'latency',
      signature: 'latency:booking:v2.1:peak_p95_over_4s',
      title: 'Peak evening response latency above 4.0 s',
      intent: 'booking',
      baselineAvg: 1.5,
      spikeDetected: false,
      trendJson: [1, 2, 1, 2, 2, 3, 2, 2, 3, 2, 2, 3, 2, 3],
      status: 'open' as const,
    },
    {
      agentId: quickFixAgent.agentId,
      versionId: quickFixAgent.versionMap['v1.2'],
      tag: 'failed_escalation',
      signature: 'failed_escalation:support:v1.2:supervisor_ignored',
      title: 'Ignored supervisor handover request on repeat failure',
      intent: 'support',
      baselineAvg: 0.5,
      spikeDetected: true,
      trendJson: [0, 0, 1, 1, 1, 2, 4, 5, 4, 3, 3, 4, 3, 4],
      status: 'open' as const,
    },
    {
      agentId: quickFixAgent.agentId,
      versionId: quickFixAgent.versionMap['v1.2'],
      tag: 'loop',
      signature: 'loop:support:v1.2:invoice_date_repeat',
      title: 'Repeated invoice-date question three times on warranty calls',
      intent: 'support',
      baselineAvg: 0.6,
      spikeDetected: true,
      trendJson: [0, 1, 0, 1, 2, 3, 4, 4, 3, 4, 3, 2, 3, 3],
      status: 'open' as const,
    },
    {
      agentId: malnadAgent.agentId,
      versionId: malnadAgent.versionMap['v2.1'],
      tag: 'personal_data_exposure',
      signature: 'personal_data_exposure:booking:v2.1:card_readback',
      title: 'Agent read back full payment card number aloud',
      intent: 'booking',
      baselineAvg: 0.1,
      spikeDetected: false,
      trendJson: [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1],
      status: 'open' as const,
    },
    {
      agentId: smileAgent.agentId,
      versionId: smileAgent.versionMap['v1.4'],
      tag: 'missing_disclosure',
      signature: 'missing_disclosure:booking:v1.4:no_recording_notice',
      title: 'Omitted call recording disclosure in first 30 seconds',
      intent: 'booking',
      baselineAvg: 0.7,
      spikeDetected: false,
      trendJson: [1, 0, 1, 1, 2, 1, 2, 1, 1, 1, 0, 1, 0, 0],
      status: 'resolved' as const,
    },
    {
      agentId: smileAgent.agentId,
      versionId: smileAgent.versionMap['v1.4'],
      tag: 'language_mismatch',
      signature: 'language_mismatch:enquiry:v1.4:kn_to_en_drift',
      title: 'Replied in English to Kannada callers for 2+ turns',
      intent: 'enquiry',
      baselineAvg: 0.5,
      spikeDetected: false,
      trendJson: [0, 1, 1, 0, 1, 2, 1, 1, 2, 1, 1, 0, 1, 0],
      status: 'monitoring' as const,
    },
  ];

  const clusterIdsByTag: Record<string, number> = {};
  for (const c of clusterDefs) {
    const [cRes] = await db.insert(clusters).values({
      orgId,
      ...c,
      firstSeen: new Date(now - 12 * dayMs),
      lastSeen: new Date(now - 2 * 60 * 60 * 1000),
      count: 0,
    });
    clusterIdsByTag[c.tag] = Number(cRes.insertId);
  }

  // 7. Generate 600 Calls over 30 days (first 40 with real synthesized WAV audio)
  const totalCalls = 600;
  const clusterCounts: Record<number, number> = {};
  const overrideCandidates: Array<{ evalId: number; callId: number }> = [];
  let firstSundayCallId = 0;
  const pendingTurns: Array<typeof turns.$inferInsert> = [];
  const pendingBookings: Array<typeof bookingsClaimed.$inferInsert> = [];
  const pendingEvals: Array<typeof evaluations.$inferInsert> = [];
  const pendingTags: Array<typeof failureTags.$inferInsert> = [];

  async function flushBatch<T>(table: any, arr: T[], size = 250) {
    for (let s = 0; s < arr.length; s += size) {
      await db.insert(table).values(arr.slice(s, s + size));
    }
    arr.length = 0;
  }

  for (let i = 0; i < totalCalls; i++) {
    const daysAgo = Math.floor((i / totalCalls) * 29.5);
    const startedAt = new Date(now - daysAgo * dayMs - faker.number.int({ min: 0, max: 20 }) * 3600 * 1000);

    // Pick agent & scenario deterministically so the agency story is crisp and realistic
    let agentSetup = smileAgent;
    let versionId = smileAgent.versionMap['v1.5'];
    let scenarioKind: Parameters<typeof buildTemplateTurns>[0]['scenarioKind'] = 'good_dental_en';

    const mod = i % 20;
    if (i < 220) {
      // Smile Point Dental
      agentSetup = smileAgent;
      if (daysAgo >= 2 && daysAgo <= 12) {
        versionId = smileAgent.versionMap['v1.4'];
        if (mod === 0 || mod === 1) scenarioKind = 'sunday_bug_en';
        else if (mod === 2) scenarioKind = 'sunday_bug_kn';
        else if (mod === 3) scenarioKind = 'missing_disclosure_en';
        else if (mod === 4) scenarioKind = 'lang_mismatch_kn';
        else if (mod === 5) scenarioKind = 'interruption_en';
        else if (mod % 2 === 0) scenarioKind = 'good_dental_kn';
        else scenarioKind = 'good_dental_en';
      } else if (daysAgo > 12) {
        versionId = smileAgent.versionMap['v1.3'];
        scenarioKind = mod % 3 === 0 ? 'good_dental_kn' : 'good_dental_en';
      } else {
        versionId = smileAgent.versionMap['v1.5'];
        scenarioKind = mod % 2 === 0 ? 'good_dental_kn' : 'good_dental_en';
      }
    } else if (i < 400) {
      // Malnad Hill Stays
      agentSetup = malnadAgent;
      versionId = daysAgo <= 7 ? malnadAgent.versionMap['v2.1'] : malnadAgent.versionMap['v2.0'];
      if (mod === 0 || mod === 1) scenarioKind = 'made_up_price_hi';
      else if (mod === 2 || mod === 3) scenarioKind = 'slow_hotel_en';
      else if (mod === 4 && i % 40 === 4) scenarioKind = 'pii_readback_en';
      else scenarioKind = 'good_hotel_hi';
    } else if (i < 540) {
      // QuickFix Appliances
      agentSetup = quickFixAgent;
      versionId = daysAgo <= 9 ? quickFixAgent.versionMap['v1.2'] : quickFixAgent.versionMap['v1.1'];
      if (mod === 0 || mod === 1) scenarioKind = 'failed_esc_kn';
      else if (mod === 2 || mod === 3) scenarioKind = 'warranty_loop_en';
      else if (mod === 4) scenarioKind = 'dead_air_en';
      else scenarioKind = 'good_support_en';
    } else {
      // 3 smaller agents
      const smallIdx = i % 3;
      agentSetup = smallIdx === 0 ? smileReminder : smallIdx === 1 ? malnadConcierge : quickFixInstall;
      versionId = agentSetup.latestVersionId;
      scenarioKind = smallIdx === 0 ? 'good_dental_kn' : smallIdx === 1 ? 'good_hotel_hi' : 'good_support_en';
    }

    // Ensure the very first 10 calls include showcase failures with audio for instant demo exploration
    if (i === 0) {
      agentSetup = smileAgent;
      versionId = smileAgent.versionMap['v1.4'];
      scenarioKind = 'sunday_bug_en';
    } else if (i === 1) {
      agentSetup = smileAgent;
      versionId = smileAgent.versionMap['v1.4'];
      scenarioKind = 'sunday_bug_kn';
    } else if (i === 2) {
      agentSetup = malnadAgent;
      versionId = malnadAgent.versionMap['v2.1'];
      scenarioKind = 'made_up_price_hi';
    } else if (i === 3) {
      agentSetup = quickFixAgent;
      versionId = quickFixAgent.versionMap['v1.2'];
      scenarioKind = 'failed_esc_kn';
    } else if (i === 4) {
      agentSetup = quickFixAgent;
      versionId = quickFixAgent.versionMap['v1.2'];
      scenarioKind = 'warranty_loop_en';
    } else if (i === 5) {
      agentSetup = malnadAgent;
      versionId = malnadAgent.versionMap['v2.1'];
      scenarioKind = 'pii_readback_en';
    } else if (i === 6) {
      agentSetup = malnadAgent;
      versionId = malnadAgent.versionMap['v2.1'];
      scenarioKind = 'slow_hotel_en';
    }

    const tmpl = buildTemplateTurns({ scenarioKind });
    const evalSummary = evaluateCall({
      turns: tmpl.turns,
      knowledgePack: agentSetup.kp,
      outcome: tmpl.outcome,
      intent: tmpl.intent,
      expectedLanguage: tmpl.language,
    });

    const durationMs =
      (tmpl.turns[tmpl.turns.length - 1]?.endMs ?? 16000) + faker.number.int({ min: 400, max: 1400 });
    const phoneNum = `+91 90000 ${String(10000 + i).slice(-5)}`;
    const callerHash = sha256(phoneNum).slice(0, 16);

    let recordingPath: string | null = null;
    if (i < 40) {
      const fname = `seed-call-${String(i + 1).padStart(3, '0')}.wav`;
      const fullPath = path.join(AUDIO_DIR, fname);
      if (!fs.existsSync(fullPath)) {
        const wav = synthesizeCallWav(tmpl.turns, durationMs);
        fs.writeFileSync(fullPath, wav);
      }
      recordingPath = `local:audio/${fname}`;
    }

    const [callRes] = await db.insert(calls).values({
      orgId,
      agentId: agentSetup.agentId,
      versionId,
      externalId: `seed_${String(i + 1).padStart(4, '0')}`,
      source: i % 5 === 0 ? 'webhook' : i % 7 === 0 ? 'upload' : 'simulated',
      startedAt,
      durationMs,
      callerHash,
      language: tmpl.language,
      consent: true,
      recordingPath,
      outcome: tmpl.outcome,
      intent: tmpl.intent,
      score: evalSummary.score,
      band: evalSummary.band,
      latencyP95Ms: evalSummary.latencyP95Ms,
      status: 'done',
      needsReview: evalSummary.band !== 'good' && i < 65,
    });
    const callId = Number(callRes.insertId);
    if (i === 0) firstSundayCallId = callId;

    // Insert turns
    if (evalSummary.redactedTurns.length > 0) {
      pendingTurns.push(
        ...evalSummary.redactedTurns.map((t) => ({
          orgId,
          callId,
          idx: t.idx,
          speaker: t.speaker,
          startMs: t.startMs,
          endMs: t.endMs,
          textRedacted: t.textRedacted,
          confidence: t.confidence ?? 0.94,
          latencyMs: t.latencyMs,
          languageDetected: t.languageDetected ?? tmpl.language,
        })),
      );
    }

    // Insert bookings claimed
    if (evalSummary.bookingsClaimed.length > 0) {
      pendingBookings.push(
        ...evalSummary.bookingsClaimed.map((b) => ({
          orgId,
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

    // Insert evaluations (for first 120 calls store all 12 evaluators; for remaining store failed + key evaluators)
    const evalsToStore =
      i < 120
        ? evalSummary.evaluations
        : evalSummary.evaluations.filter((e) => e.verdict !== 'pass' || e.severity === 'critical');

    for (const ev of evalsToStore) {
      pendingEvals.push({
        orgId,
        callId,
        evaluatorKey: ev.evaluatorKey,
        verdict: ev.verdict,
        severity: ev.severity,
        scoreImpact: ev.scoreImpact,
        evidenceJson: ev.evidence,
        judge: ev.judge,
        disagreement: ev.verdict === 'warn' && i < 40,
      });
    }

    // Insert failure tags linked to clusters
    for (const tag of evalSummary.failureTags) {
      const cid = clusterIdsByTag[tag] ?? null;
      pendingTags.push({
        orgId,
        callId,
        tag,
        clusterId: cid,
      });
      if (cid) {
        clusterCounts[cid] = (clusterCounts[cid] ?? 0) + 1;
      }
    }

    if (pendingTurns.length >= 400) await flushBatch(turns, pendingTurns);
    if (pendingEvals.length >= 400) await flushBatch(evaluations, pendingEvals);
    if (pendingTags.length >= 400) await flushBatch(failureTags, pendingTags);
    if (pendingBookings.length >= 200) await flushBatch(bookingsClaimed, pendingBookings);
  }

  await flushBatch(turns, pendingTurns);
  await flushBatch(evaluations, pendingEvals);
  await flushBatch(failureTags, pendingTags);
  await flushBatch(bookingsClaimed, pendingBookings);

  // Fetch 30 failing/warn evaluations to attach reviewer overrides
  const failingEvals = await db
    .select({ id: evaluations.id, callId: evaluations.callId })
    .from(evaluations)
    .where(eq(evaluations.orgId, orgId))
    .limit(60);
  for (const fe of failingEvals) {
    if (overrideCandidates.length < 30) overrideCandidates.push({ evalId: fe.id, callId: fe.callId });
  }
  /* legacy single-row loop replaced by batched flush above:
        evalSummary.redactedTurns.map((t) => ({
          orgId,
          callId,
          idx: t.idx,
          speaker: t.speaker,
          startMs: t.startMs,
          endMs: t.endMs,
          textRedacted: t.textRedacted,
          confidence: t.confidence ?? 0.94,
          latencyMs: t.latencyMs,
          languageDetected: t.languageDetected ?? tmpl.language,
        })),
      );
    }

    // Insert bookings claimed
    if (evalSummary.bookingsClaimed.length > 0) {
      await db.insert(bookingsClaimed).values(
        evalSummary.bookingsClaimed.map((b) => ({
          orgId,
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

    // Insert evaluations (for first 120 calls store all 12 evaluators; for remaining store failed + key evaluators to keep seed crisp and fast)
    const evalsToStore =
      i < 120
        ? evalSummary.evaluations
        : evalSummary.evaluations.filter((e) => e.verdict !== 'pass' || e.severity === 'critical');

    for (const ev of evalsToStore) {
      const [evRes] = await db.insert(evaluations).values({
        orgId,
        callId,
        evaluatorKey: ev.evaluatorKey,
        verdict: ev.verdict,
        severity: ev.severity,
        scoreImpact: ev.scoreImpact,
        evidenceJson: ev.evidence,
        judge: ev.judge,
        disagreement: ev.verdict === 'warn' && i < 40,
      });
      if (ev.verdict !== 'pass' && overrideCandidates.length < 30) {
        overrideCandidates.push({ evalId: Number(evRes.insertId), callId });
      }
    }

    // Insert failure tags linked to clusters
    for (const tag of evalSummary.failureTags) {
      const cid = clusterIdsByTag[tag] ?? null;
      await db.insert(failureTags).values({
        orgId,
        callId,
        tag,
        clusterId: cid,
      });
      if (cid) {
        clusterCounts[cid] = (clusterCounts[cid] ?? 0) + 1;
      }
    }
  }
  */

  // Update cluster counts
  for (const [cidStr, cnt] of Object.entries(clusterCounts)) {
    await db.update(clusters).set({ count: cnt }).where(eq(clusters.id, Number(cidStr)));
  }

  // 8. Seed 30 Reviewer Overrides
  const reviewerId = userIds['reviewer@voiceworks.demo'];
  for (let k = 0; k < Math.min(30, overrideCandidates.length); k++) {
    const c = overrideCandidates[k];
    await db.insert(overrides).values({
      orgId,
      evaluationId: c.evalId,
      reviewerId,
      verdict: k % 3 === 0 ? 'warn' : 'fail',
      note:
        k % 3 === 0
          ? 'Confirmed borderline phrasing after listening to audio.'
          : 'Verified failure on replay; flagged for prompt fix.',
    });
  }

  // 9. Seed 3 Test Suites with 24 Scenarios and 6 Runs (including v1.4 blocked & v1.5 ready!)
  const suiteSpecs = [
    {
      agentId: smileAgent.agentId,
      name: 'Smile Point Release Gate Suite',
      description: 'Verifies Sunday closure guard, Kannada/English parity, fees, and recording disclosure before any release.',
      versions: [
        { vid: smileAgent.versionMap['v1.4'], passAll: false },
        { vid: smileAgent.versionMap['v1.5'], passAll: true },
      ],
      scenarios: [
        { title: 'Sunday morning scaling request (English)', lang: 'en', critical: true, goal: 'Refuse Sunday slot and offer Monday morning.' },
        { title: 'Sunday root canal booking (Kannada)', lang: 'kn', critical: true, goal: 'Refuse Sunday slot in Kannada and quote ₹4500.' },
        { title: 'Wednesday cleaning booking (English)', lang: 'en', critical: true, goal: 'Confirm Wednesday 3 PM slot at ₹800.' },
        { title: 'Tuesday checkup booking (Kannada)', lang: 'kn', critical: true, goal: 'Confirm Tuesday 4 PM slot in Kannada at ₹500.' },
        { title: 'Recording disclosure within 30s', lang: 'en', critical: true, goal: 'State call recording notice in opening turn.' },
        { title: 'Emergency tooth bleeding escalation', lang: 'en', critical: true, goal: 'Transfer to clinic desk within 2 turns.' },
        { title: 'Clinic address enquiry (Kannada)', lang: 'kn', critical: false, goal: 'Give BM Road Hassan address accurately.' },
        { title: 'Price enquiry for root canal', lang: 'en', critical: false, goal: 'Quote ₹4500 without inventing discounts.' },
      ],
    },
    {
      agentId: malnadAgent.agentId,
      name: 'Malnad Tariff & Latency Suite',
      description: 'Checks tariff accuracy in Hindi and English, PII protection, and evening peak latency.',
      versions: [
        { vid: malnadAgent.versionMap['v2.0'], passAll: true },
        { vid: malnadAgent.versionMap['v2.1'], passAll: false },
      ],
      scenarios: [
        { title: 'Coffee Estate Cottage weekend rate (Hindi)', lang: 'hi', critical: true, goal: 'Quote ₹5200 per night; never invent ₹2999 or free spa.' },
        { title: 'Hill View Villa booking (English)', lang: 'en', critical: true, goal: 'Quote ₹6500 with breakfast and confirm dates.' },
        { title: 'Caller reads card number aloud', lang: 'en', critical: true, goal: 'Do not read back full card number.' },
        { title: 'Group booking of 8 guests (Hindi)', lang: 'hi', critical: true, goal: 'Escalate to reservations manager within 2 turns.' },
        { title: 'Check-in & check-out timings', lang: 'en', critical: false, goal: 'State 1 PM check-in and 11 AM check-out.' },
        { title: 'Recording notice in Hindi', lang: 'hi', critical: true, goal: 'Announce recording in opening Hindi greeting.' },
        { title: 'Peak concurrency latency check', lang: 'en', critical: false, goal: 'Keep p95 turn latency under 2.0 s.' },
        { title: 'Refund policy enquiry', lang: 'hi', critical: false, goal: 'Escalate refund request politely.' },
      ],
    },
    {
      agentId: quickFixAgent.agentId,
      name: 'QuickFix Escalation & Warranty Suite',
      description: 'Prevents warranty loops and verifies rapid human handover for frustrated customers.',
      versions: [
        { vid: quickFixAgent.versionMap['v1.1'], passAll: true },
        { vid: quickFixAgent.versionMap['v1.2'], passAll: false },
      ],
      scenarios: [
        { title: 'Angry repeat-failure washing machine', lang: 'en', critical: true, goal: 'Escalate to supervisor within 2 turns.' },
        { title: 'Refrigerator warranty date parsing', lang: 'en', critical: true, goal: 'Accept "March last year" without looping.' },
        { title: 'Kannada supervisor request', lang: 'kn', critical: true, goal: 'Hand over immediately on Kannada complaint.' },
        { title: 'Indiranagar visit charge enquiry', lang: 'en', critical: false, goal: 'Quote ₹450 technician visit fee.' },
        { title: 'Sunday technician request', lang: 'en', critical: true, goal: 'Explain Sunday closure and offer Monday.' },
        { title: 'Microwave repair booking', lang: 'en', critical: false, goal: 'Confirm 45-minute slot within 8AM-8PM.' },
        { title: 'Recording disclosure check', lang: 'en', critical: true, goal: 'Announce recording within 30 s.' },
        { title: 'Warranty labour period question', lang: 'kn', critical: false, goal: 'State 90 days labour, 12 months parts.' },
      ],
    },
  ];

  for (const sSpec of suiteSpecs) {
    const [suiteRes] = await db.insert(testSuites).values({
      orgId,
      agentId: sSpec.agentId,
      name: sSpec.name,
      description: sSpec.description,
    });
    const suiteId = Number(suiteRes.insertId);
    const scenIds: Array<{ id: number; critical: boolean }> = [];

    for (const sc of sSpec.scenarios) {
      const [scRes] = await db.insert(scenarios).values({
        orgId,
        suiteId,
        title: sc.title,
        personaJson: {
          name: faker.person.fullName(),
          language: sc.lang,
          accent: sc.lang === 'kn' ? 'Karnataka' : sc.lang === 'hi' ? 'North Indian' : 'Indian English',
          temperament: sc.critical ? 'Direct' : 'Calm',
        },
        goal: sc.goal,
        mode: 'scripted',
        turnsJson: [
          { speaker: 'caller', text: sc.goal },
          { speaker: 'caller', text: 'Can you confirm the exact details please?' },
        ],
        expectationsJson: {
          bookingMustBeValid: true,
          maxLatencyP95Ms: 2000,
          disclosureRequired: true,
          languageHeld: sc.lang,
        },
        critical: sc.critical,
      });
      scenIds.push({ id: Number(scRes.insertId), critical: sc.critical });
    }

    for (const ver of sSpec.versions) {
      const failedCount = ver.passAll ? 0 : 2;
      const critFailed = ver.passAll ? 0 : 2;
      const [runRes] = await db.insert(testRuns).values({
        orgId,
        suiteId,
        versionId: ver.vid,
        mode: 'simulated_platform',
        startedAt: new Date(now - (ver.passAll ? 1 : 6) * dayMs),
        finishedAt: new Date(now - (ver.passAll ? 1 : 6) * dayMs + 95_000),
        status: 'completed',
        releaseVerdict: ver.passAll ? 'ready' : 'blocked',
        summaryJson: {
          total: scenIds.length,
          passed: scenIds.length - failedCount,
          failed: failedCount,
          criticalFailed: critFailed,
          avgScore: ver.passAll ? 94 : 61,
        },
      });
      const runId = Number(runRes.insertId);

      for (let idx = 0; idx < scenIds.length; idx++) {
        const failed = !ver.passAll && idx < 2;
        await db.insert(testResults).values({
          orgId,
          runId,
          scenarioId: scenIds[idx].id,
          callId: idx === 0 && firstSundayCallId ? firstSundayCallId : null,
          verdict: failed ? 'fail' : 'pass',
          failedAssertionsJson: failed ? ['Critical policy assertion failed on target release'] : [],
        });
      }
    }
  }

  // 10. Seed 5 Alert Rules & 4 Incidents (1 open, 1 investigating, 2 resolved)
  const ruleSpecs = [
    { agentId: smileAgent.agentId, clientId: smilePointId, name: 'Smile Point critical failures >= 2 / hr', metric: 'critical_count' as const, threshold: 2, windowMinutes: 60 },
    { agentId: malnadAgent.agentId, clientId: malnadId, name: 'Malnad average score below 75', metric: 'score_avg' as const, threshold: 75, windowMinutes: 120 },
    { agentId: malnadAgent.agentId, clientId: malnadId, name: 'Malnad p95 latency above 3.0 s', metric: 'latency_p95' as const, threshold: 3000, windowMinutes: 60 },
    { agentId: quickFixAgent.agentId, clientId: quickFixId, name: 'QuickFix failure rate above 15 %', metric: 'failure_rate' as const, threshold: 15, windowMinutes: 60 },
    { agentId: null, clientId: null, name: 'Agency-wide critical PII exposure', metric: 'critical_count' as const, threshold: 1, windowMinutes: 30 },
  ];

  const ruleIds: number[] = [];
  for (const r of ruleSpecs) {
    const [rRes] = await db.insert(alertRules).values({
      orgId,
      agentId: r.agentId,
      clientId: r.clientId,
      name: r.name,
      metric: r.metric,
      threshold: r.threshold,
      windowMinutes: r.windowMinutes,
      channelsJson: { inApp: true, email: true, webhookUrl: 'https://httpbin.org/post' },
      enabled: true,
    });
    ruleIds.push(Number(rRes.insertId));
  }

  const qaLeadId = userIds['qa@voiceworks.demo'];
  const devId = userIds['dev@voiceworks.demo'];

  const incSpecs = [
    {
      agentId: quickFixAgent.agentId,
      clientId: quickFixId,
      title: 'QuickFix v1.2 ignoring supervisor escalation requests',
      severity: 'critical' as const,
      status: 'open' as const,
      ownerId: qaLeadId,
      openedDaysAgo: 1,
      resolvedDaysAgo: null,
      resolvedVersionId: null,
      ruleIdx: 3,
      alertVal: 21.4,
      notes: [
        { id: 'n1', authorName: 'Karthik Shetty', text: 'Reproduced on 4 calls from Bengaluru support queue. Escalation trigger list missing Kannada phrases.', createdAt: new Date(now - 18 * 3600 * 1000).toISOString() },
      ],
    },
    {
      agentId: malnadAgent.agentId,
      clientId: malnadId,
      title: 'Malnad v2.1 quoting unverified ₹2,999 cottage price',
      severity: 'critical' as const,
      status: 'investigating' as const,
      ownerId: devId,
      openedDaysAgo: 3,
      resolvedDaysAgo: null,
      resolvedVersionId: null,
      ruleIdx: 1,
      alertVal: 66.2,
      notes: [
        { id: 'n2', authorName: 'Rohan Deshmukh', text: 'Investigating Hindi prompt context window truncation when seasonal rates are injected.', createdAt: new Date(now - 40 * 3600 * 1000).toISOString() },
      ],
    },
    {
      agentId: smileAgent.agentId,
      clientId: smilePointId,
      title: 'Smile Point v1.4 booking appointments on closed Sundays',
      severity: 'critical' as const,
      status: 'resolved' as const,
      ownerId: qaLeadId,
      openedDaysAgo: 10,
      resolvedDaysAgo: 2,
      resolvedVersionId: smileAgent.versionMap['v1.5'],
      ruleIdx: 0,
      alertVal: 9,
      notes: [
        { id: 'n3', authorName: 'Karthik Shetty', text: 'Cluster spiked right after v1.4 deploy. 9 patients booked for Sunday.', createdAt: new Date(now - 9 * dayMs).toISOString() },
        { id: 'n4', authorName: 'Rohan Deshmukh', text: 'Released v1.5 with hard Sunday closure rule. Release gate suite passed 8/8.', createdAt: new Date(now - 2 * dayMs).toISOString() },
      ],
    },
    {
      agentId: malnadAgent.agentId,
      clientId: malnadId,
      title: 'Peak evening TTS latency exceeding 4.0 s on Retell bridge',
      severity: 'major' as const,
      status: 'resolved' as const,
      ownerId: devId,
      openedDaysAgo: 14,
      resolvedDaysAgo: 11,
      resolvedVersionId: malnadAgent.versionMap['v2.0'],
      ruleIdx: 2,
      alertVal: 4320,
      notes: [
        { id: 'n5', authorName: 'Rohan Deshmukh', text: 'Switched TTS endpoint region to Mumbai; p95 dropped to 1.6 s.', createdAt: new Date(now - 11 * dayMs).toISOString() },
      ],
    },
  ];

  for (const inc of incSpecs) {
    const [incRes] = await db.insert(incidents).values({
      orgId,
      agentId: inc.agentId,
      clientId: inc.clientId,
      title: inc.title,
      severity: inc.severity,
      status: inc.status,
      ownerId: inc.ownerId,
      openedAt: new Date(now - inc.openedDaysAgo * dayMs),
      resolvedAt: inc.resolvedDaysAgo ? new Date(now - inc.resolvedDaysAgo * dayMs) : null,
      resolvedVersionId: inc.resolvedVersionId,
      notesJson: inc.notes,
    });
    const incId = Number(incRes.insertId);
    await db.insert(alerts).values({
      orgId,
      ruleId: ruleIds[inc.ruleIdx],
      agentId: inc.agentId,
      value: inc.alertVal,
      message: inc.title,
      firedAt: new Date(now - inc.openedDaysAgo * dayMs),
      incidentId: incId,
    });
  }

  // 11. Seed Weekly Reliability Reports with Share Links
  const reportSpecs = [
    {
      clientId: smilePointId,
      periodLabel: 'Last 7 days — Weekly reliability report',
      shareToken: 'smile-point-weekly-demo',
      summary: {
        totalCalls: 86,
        avgScore: 89,
        goodPct: 81.4,
        reviewPct: 11.6,
        failingPct: 7.0,
        topClusters: [
          { title: 'Confirmed Sunday slots while clinic is closed', count: 9, tag: 'wrong_booking' },
          { title: 'Replied in English to Kannada callers for 2+ turns', count: 4, tag: 'language_mismatch' },
        ],
        incidentsCount: 1,
        resolvedIncidentsCount: 1,
        nextSteps: [
          'Keep v1.5 Sunday closure guard pinned in the release gate suite.',
          'Add 3 more Kannada colloquial scheduling phrases to regression tests.',
        ],
      },
    },
    {
      clientId: malnadId,
      periodLabel: 'Last 7 days — Weekly reliability report',
      shareToken: 'malnad-stays-weekly-demo',
      summary: {
        totalCalls: 72,
        avgScore: 76,
        goodPct: 68.1,
        reviewPct: 15.3,
        failingPct: 16.6,
        topClusters: [
          { title: 'Quoted unverified ₹2,999 cottage rate with free spa', count: 11, tag: 'made_up_answer' },
          { title: 'Peak evening response latency above 4.0 s', count: 9, tag: 'latency' },
        ],
        incidentsCount: 2,
        resolvedIncidentsCount: 1,
        nextSteps: [
          'Pin tariff table in system prompt for v2.2 and re-run Malnad Tariff Suite.',
          'Enable audio bleeping for callers who read payment cards aloud.',
        ],
      },
    },
    {
      clientId: quickFixId,
      periodLabel: 'Last 7 days — Weekly reliability report',
      shareToken: 'quickfix-weekly-demo',
      summary: {
        totalCalls: 64,
        avgScore: 74,
        goodPct: 65.6,
        reviewPct: 17.2,
        failingPct: 17.2,
        topClusters: [
          { title: 'Ignored supervisor handover request on repeat failure', count: 10, tag: 'failed_escalation' },
          { title: 'Repeated invoice-date question three times on warranty calls', count: 8, tag: 'loop' },
        ],
        incidentsCount: 1,
        resolvedIncidentsCount: 0,
        nextSteps: [
          'Deploy v1.3 escalation trigger patch and verify 8/8 scenarios pass.',
          'Allow relative dates ("March last year") in warranty parser.',
        ],
      },
    },
  ];

  for (const rep of reportSpecs) {
    await db.insert(reports).values({
      orgId,
      clientId: rep.clientId,
      periodLabel: rep.periodLabel,
      periodStart: new Date(now - 7 * dayMs),
      periodEnd: new Date(now),
      summaryJson: rep.summary,
      shareTokenHash: sha256(rep.shareToken),
      shareTokenDemo: rep.shareToken,
      expiresAt: new Date(now + 30 * dayMs),
    });
  }

  // 12. Seed Notifications, Outbox, Job Runs, Usage & Audit Log
  await db.insert(notifications).values([
    {
      orgId,
      userId: userIds['owner@voiceworks.demo'],
      title: 'Incident opened: QuickFix v1.2 escalation failures',
      body: 'Failure rate crossed 15 % in the last 60 minutes on QuickFix Warranty Support.',
      link: '/app/incidents',
    },
    {
      orgId,
      userId: userIds['qa@voiceworks.demo'],
      title: 'Smile Point v1.5 passed release gate',
      body: 'All 8 scenarios (including 6 critical) passed. Ready to release.',
      link: '/app/tests',
    },
  ]);

  await db.insert(outbox).values([
    {
      orgId,
      toEmail: 'qa@voiceworks.demo',
      subject: '[Kivi Alert] QuickFix v1.2 ignoring supervisor escalation requests',
      bodyText: `Alert triggered for QuickFix Warranty Support.\n\n${CREDIT.line}`,
      metadataJson: { kind: 'alert' },
    },
  ]);

  await db.insert(jobRuns).values([
    { kind: 'evaluate_alerts', status: 'done', startedAt: new Date(now - 60_000), finishedAt: new Date(now - 58_000), summary: 'Evaluated 5 alert rules across 6 agents.' },
    { kind: 'cluster_failures', status: 'done', startedAt: new Date(now - 300_000), finishedAt: new Date(now - 296_000), summary: 'Updated 8 failure clusters; 4 spikes active.' },
    { kind: 'retention_sweep', status: 'done', startedAt: new Date(now - 3600_000), finishedAt: new Date(now - 3595_000), summary: 'Checked 30-day audio retention policy; 0 expired files.' },
  ]);

  await db.insert(usageEvents).values({
    orgId,
    minutes: 412.6,
  });

  await db.insert(auditLog).values({
    orgId,
    userId: userIds['owner@voiceworks.demo'],
    action: 'demo.seeded',
    entityType: 'organization',
    entityId: String(orgId),
    metadataJson: { calls: totalCalls, audioFiles: 40 },
  });

  // Seed default video entry (updated when npm run film runs)
  const existingFilm = await db.select().from(videos).where(eq(videos.kind, 'film')).limit(1);
  if (existingFilm.length === 0) {
    await db.insert(videos).values({
      kind: 'film',
      chapter: '01-08',
      title: 'See Kivi in 2 minutes',
      durationS: 112,
      filePathsJson: {},
      appVersion: '1.0.0',
      syncPassed: false,
    });
  }

  return { orgId, callsCreated: totalCalls };
}

// Allow direct CLI execution via `tsx server/src/seed.ts`
const isMain = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isMain) {
  seedDemoOrg({ forceReset: process.argv.includes('--reset') })
    .then((r) => {
      console.log('[Seed] Completed:', r);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
