<!--
  Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->

# Kivi Design System — "Quiet control room"

## 1. Aesthetic & Brand Philosophy
- **Theme:** Quiet control room — a calm monitoring room at night with deep blue-black surfaces, one signal blue (`--primary`) for action, clear green/amber/red score bands, and distinct warm/cool speaker colours (`--caller` / `--agent`).
- **Themes:** Dark is default; Light is a full theme for reports and daytime review.
- **Strict prohibitions:** No surface gradients, glassmorphism, neon glows, purple, emoji icons, or stock photos. Waveforms and transcripts are the imagery.
- **Pulse motif:** A short heartbeat trace used in the logo, empty states, page-title dividers, and landing section markers. When everything is healthy it lies almost flat.

## 2. Colour Tokens (`client/src/styles/tokens.css`)
| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `--paper` | `#0B0F14` | `#F7F9FC` | App background |
| `--surface` | `#121820` | `#FFFFFF` | Panels, cards, player |
| `--surface-2` | `#19212C` | `#EEF2F7` | Hover, inputs at rest, table stripes |
| `--line` | `#26303D` | `#D9E0EA` | Hairlines, waveform grid |
| `--ink` | `#E6ECF3` | `#111827` | Primary text |
| `--ink-2` | `#93A0B2` | `#576174` | Secondary text |
| `--primary` | `#5B9BFF` | `#1F5FD6` | Primary buttons, links, focus ring, playhead |
| `--on-primary` | `#04122E` | `#FFFFFF` | Text on primary |
| `--good` | `#3FCB8B` | `#1E7A4C` | Good (>= 80), passed |
| `--review` | `#F2C14E` | `#8A5D00` | Needs review (60-79), warnings |
| `--failing` | `#FF6B6B` | `#B42318` | Failing (< 60), critical, destructive |
| `--caller` | `#F2A65A` | `#A65A00` | Caller speech |
| `--agent` | `#7FD1C1` | `#1E7A6E` | Agent speech |

## 3. Typography
- **UI & Display:** Onest (400, 500, 600, 700)
- **Monospace:** JetBrains Mono (400, 500, ligatures off)
- **Regional scripts:** Noto Sans Kannada (400, 600) and Noto Sans Devanagari (400, 600)
- **Scale:** `display` 60/64 (clamp 38-60), `h1` 26/32, `h2` 20/28, `h3` 16/24, `body` 15/24 (transcript 16/26), `body-sm` 13/20, `label` 12/16, `figure-xl` 40/44 tabular.
- **Formatting:** Timecodes `02:41.3`, latency `1.8 s`, scores `72 / 100`, percentages `4.2 %`. Sentence case everywhere.

## 4. Spacing, Shape, Elevation
- Spacing scale: `4, 8, 12, 16, 20, 24, 32, 40, 56, 80` px.
- Radius: `6px` (inputs, pills), `10px` (buttons, cards), `16px` (dialogs, browser frames).
- Shadows: `--shadow-1` (popovers), `--shadow-2` (dialogs, browser frames).
- Control heights: `32px`, `40px`, `48px`. Touch targets >= 44×44 px on mobile.

## 5. Motion (GSAP 3 + `@gsap/react`)
- Durations: `xs` 0.1s, `sm` 0.18s, `md` 0.3s, `lg` 0.5s, `hero` 0.9–1.2s (landing only).
- Eases: `power3.out` (enter), `power2.in` (exit).
- Stagger: 0.03s (max 20 items). Entrance offset: 8–16px.
- Reduced motion respected via `gsap.matchMedia()`. Never animate while audio plays except playhead.

## 6. 3D ("The listening field")
- Allowed only on Landing Hero, Login/Signup side panel, and Onboarding finish.
- Instanced points + lines in token colours, lazy loaded, `<Canvas dpr={[1, 1.5]} frameloop="demand">`, paused off-screen, static fallback for reduced motion / no WebGL / low memory.

## 7. Credits & Contact
- Source of truth: `shared/credits.ts`.
- Full credit line & WhatsApp contact `+91 8861 241984` on all Kivi public pages, app sidebar footer, `/app/about`, and all videos.
- Shared client reports (`/r/:token` and PDFs) show only "Powered by Kivi · Design & developed by mydesignnexus".
