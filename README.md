# Kivi

**MDN-DEMO-SW-21** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-21 |
| Live demo | https://kivi-awfbackx.manus.space/ |
| Prompt | https://drive.google.com/file/d/1Do4IJtAzO-FdEAifbW2J4IWe-jQo4Ida/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/15gHLvPfsfwC_smMk8ecvg_VUZy-3X8UY/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

# Kivi (ಕಿವಿ) — Voice AI Quality & Monitoring Platform

> **Hear every call your AI agent makes.**  
> Design & developed by [mydesignnexus](https://www.mydesignnexus.in/) · WhatsApp Contact: `+91 8861 241984`

Kivi is a full-stack, multi-tenant QA and monitoring platform for AI voice agents operating in **English, Kannada, and Hindi**. Built around the **Quiet control room** design system, Kivi ingests production calls via signed HMAC-SHA256 webhooks or manual uploads, redacts personal data before storage, scores every call across 12 built-in evaluators (with a critical score cap at 40), groups version regressions, and gates new prompt releases with simulated callers.

## Quick Start

```bash
pnpm install
pnpm db:push
pnpm seed
pnpm dev
```

## Demo Accounts (VoiceWorks Studio)

All demo accounts share password `Demo@12345`:

| Role | Email | Scope |
| --- | --- | --- |
| Agency Owner | `owner@voiceworks.demo` | Full workspace, usage ("Demo plan, no billing"), reset demo |
| QA Lead | `qa@voiceworks.demo` | Evaluators, overrides, test suites, alerts, reports |
| Reviewer | `reviewer@voiceworks.demo` | Review queue, call replay, audio, overrides |
| Developer | `dev@voiceworks.demo` | Agents, versions, webhooks, test suites |
| Client Viewer | `client@smilepoint.demo` | Scoped read-only access to Smile Point Dental |
| Platform Admin | `admin@kivi.demo` | Cross-org `/admin` console |

## Scripts

- `pnpm dev` — Start Express + Vite development server on port 3000
- `pnpm check` — Full-stack TypeScript check (`tsc --noEmit`)
- `pnpm test` — Run Vitest domain & platform test suite (16/16 passing)
- `pnpm lint:design` — Verify zero design-system violations
- `pnpm check:credits` — Verify `mydesignnexus` attribution and WhatsApp contact
- `pnpm film` — Render the narrated 8-chapter product film (`film/out/`)
- `pnpm build` — Build production client bundle and server bundle

## Attribution

Design & developed by **mydesignnexus** — https://www.mydesignnexus.in/  
WhatsApp Contact: **+91 8861 241984**
