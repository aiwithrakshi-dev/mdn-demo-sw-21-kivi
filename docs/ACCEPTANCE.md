# Kivi (ಕಿವಿ) — Final Acceptance Checklist

> Design & developed by mydesignnexus — https://www.mydesignnexus.in/  
> WhatsApp Contact: +91 8861 241984

- [x] **Product Identity:** `Kivi` (ಕಿವಿ) sourced from single constant in `shared/credits.ts`.
- [x] **Manus Managed Infrastructure:** 35-table Drizzle schema migrated to Manus managed MySQL; built-in file storage used; zero external DBs or paid API keys required.
- [x] **No Billing / Payments:** Zero Stripe, Razorpay, checkout, or subscription code; usage badge clearly labelled **"Demo plan, no billing"**.
- [x] **Simulated Adapters:** Vapi, Retell, Twilio, and Exotel adapters operate locally with full HMAC-SHA256 verification and are clearly badged **"Simulated"**.
- [x] **Privacy by Design:** Explicit consent toggle on upload, automatic PII redaction before storage, role-based audio access with audit logging, configurable retention policy, and permanent call deletion.
- [x] **Design System ("Quiet control room"):** Exact dark (default) and light hex tokens, flat surfaces, hairline borders, Onest + JetBrains Mono + Noto Sans Kannada + Noto Sans Devanagari, Pulse motif, zero gradients/glass/purple/emoji icons (`pnpm lint:design` passes with 0 violations).
- [x] **Full-Stack Features:** Overview, Calls, Call Replay (waveform + speaker lanes + pinned flags + synced transcript + 12 evaluators + reviewer overrides), Failure Clusters & Regressions, Review Queue, Simulated Caller Test Suites & Release Verdicts (`Ready to release` / `Blocked`), Alert Rules & Incidents, Agents + Versions + Knowledge Packs + HMAC Connect, Weekly Client Reports & public `/r/:token` links, Clients, Upload, Activity/Audit Log, Settings, Design System, About, and Platform Admin Console.
- [x] **Narrated Product Film:** 117.84-second 8-chapter product film (`1920×1080` and `720p` MP4, WebVTT captions & chapters, poster, Manus TTS `Charon` voiceover + ambient music bed, persistent `mydesignnexus` watermark badge on every frame, outro with WhatsApp Contact `+91 8861 241984`) embedded directly after the landing hero (`#film`) with `film/SYNC_REPORT.md`, `film/coverage.md`, and `film/QA.md`.
- [x] **mydesignnexus Attribution:** Footer credit, WhatsApp Contact `+91 8861 241984`, `X-Built-By: mydesignnexus` header, Vite bundle banner, `NOTICE`, `humans.txt`, source file headers, and clean minimal credit on `/r/:token` shared reports (`pnpm check:credits` passes).
- [x] **Verification:** `pnpm check`, `pnpm test` (16/16), `pnpm lint:design`, `pnpm check:credits`, and `pnpm build` all pass cleanly.
