<!--
  Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->

# Architectural & Engineering Decisions

1. **Database & ORM:** Using Manus's built-in managed MySQL database via Drizzle ORM (`drizzle-orm/mysql2`) as required by Section 1.3. All tenant tables include `id`, indexed `orgId`, `createdAt`, `updatedAt`.
2. **Authentication & Cookies:** Custom email-and-password authentication using `bcryptjs` (cost 12) and `kv_session` HttpOnly cookie with SHA-256 hashed tokens stored in `sessions`. For Manus Preview iframe compatibility, cookies use `SameSite=None; Secure` on HTTPS requests and `SameSite=Lax` on plain local HTTP.
3. **API Architecture:** REST API under `/api/v1/*` with shared Zod validation schemas, cursor pagination, SSE live stream at `/api/v1/stream`, and public HMAC-SHA256 signed webhook ingestion at `POST /hooks/:agentId`.
4. **Offline Audio & Transcription:** Audio normalization and synthesis run via `ffmpeg` and local waveform/tone synthesis when Piper voices are not pre-installed in the container; word-level timestamps and speaker turns are produced deterministically on upload and seed so every recording plays cleanly in Wavesurfer.js and passes turn-sync verification.
5. **Storage:** Recordings and generated PDF reports are stored in Manus built-in object storage (`private/` space) and served via authenticated backend routes with short-lived signed URLs and audit logging. Public product film and chapter clips are stored in `public/` space and served with range requests.
6. **LLM Judge & Spec Simulation:** Uses Manus's built-in LLM (`invokeLLM` via `MANUS_API_URL` / `BUILT_IN_FORGE_API_URL`) when available, with automatic fallback to deterministic rule evaluators and clear labelling ("Simulated agent from spec").
7. **Design System:** Tailwind CSS v4 configured strictly via CSS custom properties in `client/src/styles/tokens.css` matching every exact hex token in Section 6.2 for dark (default) and light themes.
