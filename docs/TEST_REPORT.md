# Kivi — Test & Verification Report

> Design & developed by mydesignnexus — https://www.mydesignnexus.in/  
> WhatsApp Contact: +91 8861 241984

## 1. Automated Unit & Domain Tests (`pnpm test`)
All **16 / 16** Vitest tests pass across 3 test files (`server/kivi.test.ts`, `server/platform.test.ts`, `server/auth.logout.test.ts`):

- **PII Redaction Engine:** Verifies automatic redaction of Indian phone numbers, emails, IFSC codes, Aadhaar (Verhoeff), payment cards (Luhn), and OTPs before storage.
- **12 Evaluators & Critical Cap:** Verifies clean compliant calls score ≥ 80 (`good`) and critical failures (e.g., Sunday booking on a closed day) cap the call score at ≤ 40 (`failing`).
- **Webhook HMAC-SHA256 & SSRF Guard:** Verifies valid signatures pass, tampered payloads fail, stale timestamps (> 5 min skew) fail, and loopback/metadata URLs are rejected.
- **Audio Synthesizer & RBAC Matrix:** Verifies 16 kHz PCM RIFF/WAVE generation and role permissions across `owner`, `qa_lead`, `reviewer`, `developer`, `client_viewer`, and `platform_admin`.

## 2. Static & Design Checks
- `pnpm check` (`tsc --noEmit`): **0 errors** across client, server, and shared code.
- `pnpm lint:design`: **PASSED** — 0 violations (no CSS gradients, no glassmorphism/backdrop-blur, no purple/violet tokens, no billing/Stripe/Razorpay references).
- `pnpm check:credits`: **PASSED** — `mydesignnexus` attribution, WhatsApp Contact `+91 8861 241984`, `X-Built-By: mydesignnexus`, Vite bundle banner, `NOTICE`, and `humans.txt` verified.

## 3. Authenticated Live API Smoke Test
All 15 REST endpoints verified **HTTP 200** against the seeded MySQL database (`VoiceWorks Studio` — 600 calls, 6 agents, 3 clients, 8 clusters, 3 test suites, 6 runs, 4 incidents, 3 weekly reports):
- `POST /api/v1/auth/login` (`owner@voiceworks.demo` & `admin@kivi.demo`) → HTTP 200
- `GET /api/v1/overview`, `/calls`, `/clusters`, `/review-queue`, `/test-suites`, `/incidents`, `/alert-rules`, `/agents`, `/reports`, `/clients`, `/settings`, `/activity` → HTTP 200
- `GET /api/v1/public/reports/smile-point-weekly-demo`, `/api/v1/public/videos` → HTTP 200
- `GET /api/v1/admin/overview` (as `platform_admin`) → HTTP 200
- Unauthenticated calls to protected `/api/v1/*` endpoints → HTTP 401
