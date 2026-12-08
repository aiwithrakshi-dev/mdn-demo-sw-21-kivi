<!--
  Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->

# Kivi — Implementation Plan

- [x] **Phase 1: Skills & Plan** — Clone design skill library, inspect references, create `DESIGN.md`, `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/SKILLS_USED.md`.
- [ ] **Phase 2: Design System & Credits** — `shared/credits.ts`, `shared/domain.ts`, `client/src/styles/tokens.css`, Google Fonts (Onest, JetBrains Mono, Noto Sans Kannada & Devanagari), UI components, GSAP motion primitives, R3F Listening Field 3D scene, `/app/design-system`, `scripts/lint-design.ts`, `scripts/check-credits.ts`, Vite banner, `NOTICE`, `/humans.txt`.
- [ ] **Phase 3: Data Model & Seed** — Drizzle MySQL schema (all identity, agent, call, evaluation, cluster, testing, alert/incident, report, system/video tables), migrations, deterministic seed (`VoiceWorks Studio`, 3 clients, 6 agents, 600 calls, 40 WAV audio files with realistic two-speaker synthesis, 8 clusters, 3 test suites, 24 scenarios, 6 runs, 5 alert rules, 4 incidents, weekly reports).
- [ ] **Phase 4: Auth, Roles & Isolation** — Email/password auth with bcrypt, `kv_session` cookie (SameSite=None; Secure on HTTPS), 5-attempt lockout, 6 demo accounts, RBAC matrix enforcement, org/client scoping, audit log, invite & reset flows.
- [ ] **Phase 5: Clients, Agents, Versions & Knowledge Packs** — Full CRUD, version releases, KnowledgePackEditor (facts, calendar rules, must-say, never-say, escalation), Connect tab (WebhookCard, upload, simulated adapters).
- [ ] **Phase 6: Ingest** — Signed webhook `POST /hooks/:agentId` (HMAC-SHA256, replay/skew protection, SSRF-safe fetch), file upload (audio/transcript/zip), simulated adapters (Vapi, Retell, Twilio, Exotel).
- [ ] **Phase 7: Transcription, Turns & Redaction** — Audio processing pipeline with ffmpeg, turn builder, latency & dead-air computation, PII redaction (Indian phones, emails, Luhn cards, Verhoeff Aadhaar, bank/IFSC, OTPs).
- [ ] **Phase 8: Evaluators, Scores, Overrides & LLM Judge** — All 12 pure evaluators with evidence, critical cap at 40, score recomputation, reviewer overrides, optional Manus built-in LLM judge with agreement tracking.
- [ ] **Phase 9: Call Replay & Review Queue** — WaveformPlayer (wavesurfer.js + speaker lanes + flag markers + keyboard shortcuts), TranscriptView (latency chips, redaction chips, Kannada/Hindi/English), EvaluatorResult with overrides, Review Queue with keyboard verdicts.
- [ ] **Phase 10: Clusters & Regressions** — Failure cluster signatures, 7-day baseline spike detection, version regression links, "Create test scenario from cluster".
- [ ] **Phase 11: Test Suites, Guided Replay & Release Verdicts** — ScenarioEditor, RunMatrix, version comparison, Guided Replay audio/script pack, Spec Simulation via Manus LLM, "Ready to release" vs "Blocked" verdict.
- [ ] **Phase 12: Alert Rules, Alerts & Incidents** — Rule evaluator, 30-min incident grouping, IncidentTimeline, notes, resolution linked to version, simulated email outbox + real signed outgoing webhook.
- [ ] **Phase 13: Reports, Retention, Settings, Admin & Jobs** — Weekly client report PDF (Playwright Chromium), `/r/:token` share links, retention job, Settings pages, Platform Admin console (`/admin/*`), SSE `/api/v1/stream`, DB job queue & cron.
- [ ] **Phase 14: Landing Page, `/guides` & Contact Us** — Hero + 3D + SplitText + Lenis, `#film` section directly after hero, Problem, Pinned Scroll Story, Interactive Demo Replay, 12 Evaluators, Privacy, Agencies/FAQ, Contact Us (WhatsApp +91 8861 241984), Footer, Floating WhatsApp button.
- [ ] **Phase 15: Tests, Performance & Hardening** — Vitest unit & Supertest integration tests for redaction, evaluators, scoring, HMAC webhook, RBAC/isolation, clustering, alerts, credits; `docs/TEST_REPORT.md`.
- [ ] **Phase 16: Post-build UI Audit (Section 15)** — `docs/SCREEN_INVENTORY.md`, `scripts/ui-audit.ts`, multi-viewport & dark/light audit, `docs/UI_AUDIT_REPORT.md`, fixes until clean.
- [ ] **Phase 17: Feature Execution Audit (Section 16)** — `docs/FEATURE_MATRIX.md`, `scripts/click-audit.ts`, persistence & role tests, `docs/FEATURE_AUDIT_REPORT.md`.
- [ ] **Phase 18: Product Film (Section 13)** — `film/` React scenes, `film/script.json`, Manus TTS voiceover + music bed, screen clip recording, 1080p/720p/WebM + chapter clips, `film/SYNC_REPORT.md`, `film/coverage.md`, `film/QA.md`, upload to Manus storage, embed on `/#film` and `/guides`.
- [ ] **Phase 19: Checklist & Deliverables** — `docs/ACCEPTANCE.md`, `README.md`, `manus-routes.json`, final verification and checkpoint push.
