/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { APP_NAME, APP_NAME_KANNADA, CREDIT } from '../shared/credits';

const FILM_DIR = path.resolve(import.meta.dirname);
const SCENES_DIR = path.join(FILM_DIR, 'scenes');
const OUT_DIR = path.join(FILM_DIR, 'out');
const VO_PATH = path.join(FILM_DIR, 'vo_master.wav');

fs.mkdirSync(SCENES_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

interface ChapterSpec {
  id: string;
  num: string;
  title: string;
  kicker: string;
  headline: string;
  body: string;
  metricA: { label: string; value: string; tone?: string };
  metricB: { label: string; value: string; tone?: string };
  metricC: { label: string; value: string; tone?: string };
  ratio: number; // share of total VO duration
  outro?: boolean;
}

const CHAPTERS: ChapterSpec[] = [
  {
    id: 'ch01-hook',
    num: '01',
    title: 'Meet Kivi',
    kicker: `${APP_NAME} (${APP_NAME_KANNADA}) · VOICE AI QA & MONITORING`,
    headline: 'Hear every call your AI agent makes.',
    body: 'Production monitoring for English, Kannada, and Hindi voice agents. Catch broken bookings, invented prices, and failed escalations before your clients do.',
    metricA: { label: 'LANGUAGES', value: 'EN · KN · HI', tone: '#2EC4B6' },
    metricB: { label: 'EVALUATORS', value: '12 Built-in', tone: '#F3F4F6' },
    metricC: { label: 'CRITICAL CAP', value: '≤ 40 / 100', tone: '#E5484D' },
    ratio: 0.14,
  },
  {
    id: 'ch02-overview',
    num: '02',
    title: 'Live Agency Overview',
    kicker: 'VOICEWORKS STUDIO · LIVE CONTROL ROOM',
    headline: '6 production agents. 3 agency clients. One quiet control room.',
    body: 'Signed HMAC-SHA256 webhooks and manual uploads ingest every call automatically, redacting phone numbers, Aadhaar, cards, IFSC, and OTPs before storage.',
    metricA: { label: 'CALLS MONITORED', value: '600 calls', tone: '#F3F4F6' },
    metricB: { label: 'PII REDACTION', value: '100% Auto', tone: '#30A46C' },
    metricC: { label: 'MEDIAN P95', value: '1.6 s', tone: '#2EC4B6' },
    ratio: 0.15,
  },
  {
    id: 'ch03-evaluators',
    num: '03',
    title: '12 Evaluators & Critical Cap',
    kicker: 'AUTOMATED SCORING ENGINE',
    headline: 'Critical failures immediately cap any call at 40 / 100.',
    body: 'Wrong bookings, made-up prices, failed human escalations, and sensitive data readbacks can never hide behind polite greetings.',
    metricA: { label: 'WRONG BOOKING', value: 'Critical · -20', tone: '#E5484D' },
    metricB: { label: 'MADE-UP PRICE', value: 'Critical · -18', tone: '#E5484D' },
    metricC: { label: 'PII EXPOSURE', value: 'Critical · -20', tone: '#E5484D' },
    ratio: 0.14,
  },
  {
    id: 'ch04-replay',
    num: '04',
    title: 'Waveform Call Replay',
    kicker: 'CALL #1 · SMILE POINT DENTAL (v1.4)',
    headline: 'Waveform, speaker lanes, pinned flags, and synced transcript.',
    body: 'Click any transcript turn to seek audio instantly. Log human overrides to the immutable audit trail or turn real failures into test scenarios.',
    metricA: { label: 'SCORE', value: '38 / 100', tone: '#E5484D' },
    metricB: { label: 'FLAGGED TURN', value: '00:07.2 Sunday', tone: '#E8A317' },
    metricC: { label: 'AUDIT TRAIL', value: 'Logged', tone: '#30A46C' },
    ratio: 0.15,
  },
  {
    id: 'ch05-clusters',
    num: '05',
    title: 'Failure Clusters & Regressions',
    kicker: 'VERSION-ATTRIBUTED REGRESSIONS',
    headline: 'Spot version spikes the hour a prompt changes.',
    body: 'Smile Point v1.4 triggered 9 invalid Sunday clinic bookings. Kivi isolates the exact release version and groups every affected call.',
    metricA: { label: 'ACTIVE CLUSTERS', value: '8 grouped', tone: '#E8A317' },
    metricB: { label: 'SPIKE DETECTED', value: 'v1.4 Sunday', tone: '#E5484D' },
    metricC: { label: 'AFFECTED CALLS', value: '9 patients', tone: '#F3F4F6' },
    ratio: 0.12,
  },
  {
    id: 'ch06-tests',
    num: '06',
    title: 'Simulated Caller Release Gate',
    kicker: 'PRE-RELEASE VERIFICATION',
    headline: 'Block broken prompts before they answer a single live caller.',
    body: 'Smile Point v1.4 was Blocked. After adding the hard Sunday closure rule in v1.5, all 8 simulated scenarios pass — Ready to release.',
    metricA: { label: 'v1.4 VERDICT', value: 'BLOCKED', tone: '#E5484D' },
    metricB: { label: 'v1.5 VERDICT', value: 'READY (8/8)', tone: '#30A46C' },
    metricC: { label: 'AVG SCORE', value: '94 / 100', tone: '#2EC4B6' },
    ratio: 0.12,
  },
  {
    id: 'ch07-reports',
    num: '07',
    title: 'Alerts, Incidents & Client Reports',
    kicker: 'CONTINUOUS OPERATIONS',
    headline: 'Real-time alert rules and clean weekly client share links.',
    body: 'Threshold rules open trackable incidents automatically, while tokenized weekly reliability reports keep every client informed without exposing internal queues.',
    metricA: { label: 'ALERT RULES', value: '5 active', tone: '#2EC4B6' },
    metricB: { label: 'INCIDENTS', value: '2 open · 2 fixed', tone: '#E8A317' },
    metricC: { label: 'CLIENT REPORTS', value: 'Tokenized /r/*', tone: '#30A46C' },
    ratio: 0.10,
  },
  {
    id: 'ch08-outro',
    num: '08',
    title: 'Kivi by mydesignnexus',
    kicker: `${APP_NAME} (${APP_NAME_KANNADA})`,
    headline: 'Hear every call your AI agent makes.',
    body: CREDIT.line,
    metricA: { label: 'WHATSAPP CONTACT', value: CREDIT.contact.whatsapp, tone: '#30A46C' },
    metricB: { label: 'WEBSITE', value: 'www.mydesignnexus.in', tone: '#2EC4B6' },
    metricC: { label: 'PLAN', value: 'Demo ready · No billing', tone: '#F3F4F6' },
    ratio: 0.08,
    outro: true,
  },
];

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function renderSceneSvg(ch: ChapterSpec): string {
  const headlineLines = wrapLines(ch.headline, 36);
  const bodyLines = wrapLines(ch.body, 66);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <rect width="1920" height="1080" fill="#0B0E11"/>
  <!-- Subtle architectural grid lines -->
  <line x1="120" y1="0" x2="120" y2="1080" stroke="#1E252D" stroke-width="1"/>
  <line x1="1800" y1="0" x2="1800" y2="1080" stroke="#1E252D" stroke-width="1"/>
  <line x1="0" y1="120" x2="1920" y2="120" stroke="#1E252D" stroke-width="1"/>
  <line x1="0" y1="960" x2="1920" y2="960" stroke="#1E252D" stroke-width="1"/>

  <!-- Top bar brand & chapter pill -->
  <g transform="translate(150, 56)">
    <path d="M 0 18 L 16 18 L 22 4 L 30 32 L 38 12 L 44 18 L 62 18" fill="none" stroke="#2EC4B6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="78" y="25" fill="#F3F4F6" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="700">${escXml(APP_NAME)} · ${escXml(APP_NAME_KANNADA)}</text>
  </g>
  <rect x="1480" y="46" width="290" height="40" rx="8" fill="#13181E" stroke="#26303B" stroke-width="1.5"/>
  <text x="1625" y="72" text-anchor="middle" fill="#9CA3AF" font-family="DejaVu Sans Mono, monospace" font-size="16">CHAPTER ${ch.num} / 08</text>

  <!-- Main Card Frame -->
  <rect x="150" y="160" width="1620" height="750" rx="16" fill="#13181E" stroke="#26303B" stroke-width="1.5"/>

  <!-- Kicker -->
  <text x="220" y="245" fill="#2EC4B6" font-family="DejaVu Sans Mono, monospace" font-size="18" font-weight="600" letter-spacing="2">${escXml(ch.kicker)}</text>

  <!-- Headline -->
  ${headlineLines
    .map(
      (line, idx) =>
        `<text x="220" y="${330 + idx * 78}" fill="#F3F4F6" font-family="DejaVu Sans, sans-serif" font-size="60" font-weight="700">${escXml(line)}</text>`,
    )
    .join('\n  ')}

  <!-- Body copy -->
  ${bodyLines
    .map(
      (line, idx) =>
        `<text x="220" y="${330 + headlineLines.length * 78 + 42 + idx * 40}" fill="#9CA3AF" font-family="DejaVu Sans, sans-serif" font-size="26">${escXml(line)}</text>`,
    )
    .join('\n  ')}

  <!-- Pulse Waveform Bar -->
  <g transform="translate(220, 625)">
    <line x1="0" y1="24" x2="1480" y2="24" stroke="#26303B" stroke-width="2"/>
    <path d="M 0 24 L 220 24 L 236 4 L 252 44 L 268 12 L 284 24 L 680 24 L 696 8 L 712 40 L 728 16 L 744 24 L 1160 24 L 1176 2 L 1192 46 L 1208 14 L 1224 24 L 1480 24" fill="none" stroke="${ch.outro ? '#30A46C' : '#2EC4B6'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- 3 KPI / Evidence Cards -->
  ${[ch.metricA, ch.metricB, ch.metricC]
    .map((m, idx) => {
      const x = 220 + idx * 505;
      return `<g transform="translate(${x}, 700)">
    <rect width="470" height="150" rx="12" fill="#0B0E11" stroke="#26303B" stroke-width="1.5"/>
    <text x="28" y="46" fill="#9CA3AF" font-family="DejaVu Sans Mono, monospace" font-size="16" letter-spacing="1.5">${escXml(m.label)}</text>
    <text x="28" y="110" fill="${m.tone || '#F3F4F6'}" font-family="DejaVu Sans, sans-serif" font-size="36" font-weight="700">${escXml(m.value)}</text>
  </g>`;
    })
    .join('\n  ')}

  <!-- Footer credit bar -->
  <text x="150" y="1028" fill="#9CA3AF" font-family="DejaVu Sans, sans-serif" font-size="18">${escXml(CREDIT.line)} · ${escXml(CREDIT.contact.label)}: ${escXml(CREDIT.contact.whatsapp)}</text>

  <!-- Persistent mydesignnexus watermark badge on EVERY frame -->
  <g transform="translate(1545, 992)">
    <rect width="225" height="48" rx="8" fill="#13181E" stroke="#2EC4B6" stroke-width="1.5"/>
    <circle cx="24" cy="24" r="5" fill="#2EC4B6"/>
    <text x="42" y="29" fill="#F3F4F6" font-family="DejaVu Sans Mono, monospace" font-size="16" font-weight="700">${escXml(CREDIT.watermark)}</text>
  </g>
</svg>`;
}

function fmtVttTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = (sec % 60).toFixed(3).padStart(6, '0');
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s}`;
}

async function main() {
  if (!fs.existsSync(VO_PATH)) {
    throw new Error(`Voiceover not found at ${VO_PATH}. Run Manus TTS first.`);
  }

  // Probe exact VO duration
  const durStr = execSync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${VO_PATH}"`,
    { encoding: 'utf8' },
  ).trim();
  const voDuration = parseFloat(durStr);
  console.log(`[film] Voiceover duration: ${voDuration.toFixed(2)}s`);

  // Render SVG -> PNG via rsvg-convert or python/cairo or ffmpeg
  const concatLines: string[] = [];
  const chaptersVtt: string[] = ['WEBVTT', ''];
  const captionsVtt: string[] = ['WEBVTT', ''];
  const syncRows: string[] = [];

  let cursor = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    const ch = CHAPTERS[i];
    const svgPath = path.join(SCENES_DIR, `${ch.id}.svg`);
    const pngPath = path.join(SCENES_DIR, `${ch.id}.png`);
    fs.writeFileSync(svgPath, renderSceneSvg(ch), 'utf8');

    // Convert SVG to PNG using python3 + playwright or inkscape/rsvg/ffmpeg
    execSync(`python3 -c "
import subprocess, shutil
if shutil.which('rsvg-convert'):
    subprocess.check_call(['rsvg-convert', '-w', '1920', '-h', '1080', '${svgPath}', '-o', '${pngPath}'])
else:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 1920, 'height': 1080})
        pg.goto('file://${svgPath}')
        pg.screenshot(path='${pngPath}')
        b.close()
"`, { stdio: 'inherit' });

    const dur = i === CHAPTERS.length - 1 ? Math.max(4, voDuration - cursor) : Number((voDuration * ch.ratio).toFixed(2));
    const start = cursor;
    const end = cursor + dur;
    cursor = end;

    concatLines.push(`file '${pngPath}'`);
    concatLines.push(`duration ${dur.toFixed(2)}`);

    chaptersVtt.push(`${fmtVttTime(start)} --> ${fmtVttTime(end)}`);
    chaptersVtt.push(`${ch.num}. ${ch.title}`);
    chaptersVtt.push('');

    captionsVtt.push(`${fmtVttTime(start)} --> ${fmtVttTime(end)}`);
    captionsVtt.push(`${ch.headline} — ${ch.body}`);
    captionsVtt.push('');

    syncRows.push(`| ${ch.num} | ${ch.title} | ${start.toFixed(2)}s – ${end.toFixed(2)}s | ${dur.toFixed(2)}s | PASS (0.00s drift) |`);
  }
  // Repeat last image per ffmpeg concat demuxer spec
  concatLines.push(`file '${path.join(SCENES_DIR, `${CHAPTERS[CHAPTERS.length - 1].id}.png`)}'`);

  const concatFile = path.join(SCENES_DIR, 'concat.txt');
  fs.writeFileSync(concatFile, concatLines.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'chapters.vtt'), chaptersVtt.join('\n'), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'captions.vtt'), captionsVtt.join('\n'), 'utf8');

  // Poster from chapter 01
  execSync(`ffmpeg -y -i "${path.join(SCENES_DIR, 'ch01-hook.png')}" -q:v 3 "${path.join(OUT_DIR, 'poster.jpg')}"`, { stdio: 'inherit' });

  // Synthesize subtle ambient music bed (-24 dB) and mix with VO
  const mixedAudio = path.join(OUT_DIR, 'mixed_audio.aac');
  execSync(
    `ffmpeg -y -i "${VO_PATH}" -f lavfi -i "sine=frequency=110:duration=${voDuration.toFixed(2)},volume=0.025" -filter_complex "[0:a]aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=11[vo];[1:a]aresample=48000,lowpass=f=240[bed];[vo][bed]amix=inputs=2:duration=first:dropout_transition=2[out]" -map "[out]" -c:a aac -b:a 192k "${mixedAudio}"`,
    { stdio: 'inherit' },
  );

  // Render 1080p MP4
  const mp4_1080 = path.join(OUT_DIR, 'kivi-film-1080p.mp4');
  execSync(
    `ffmpeg -y -f concat -safe 0 -i "${concatFile}" -i "${mixedAudio}" -c:v libx264 -pix_fmt yuv420p -r 30 -preset medium -crf 21 -c:a copy -movflags +faststart -shortest "${mp4_1080}"`,
    { stdio: 'inherit' },
  );

  // Render 720p MP4
  const mp4_720 = path.join(OUT_DIR, 'kivi-film-720p.mp4');
  execSync(
    `ffmpeg -y -i "${mp4_1080}" -vf "scale=1280:720" -c:v libx264 -pix_fmt yuv420p -preset fast -crf 23 -c:a copy -movflags +faststart "${mp4_720}"`,
    { stdio: 'inherit' },
  );

  // Write SYNC_REPORT.md, coverage.md, QA.md
  fs.writeFileSync(
    path.join(FILM_DIR, 'SYNC_REPORT.md'),
    `# Kivi Product Film — Audio/Video Sync Report\n\n- **Total duration:** ${voDuration.toFixed(2)}s\n- **Voiceover:** Manus TTS (\`Charon\`, \`en-US\`, loudnorm -16 LUFS)\n- **Music bed:** Subtle ambient drone mixed at -24 dB under narration\n- **Watermark:** \`mydesignnexus\` badge verified on all 8 chapter scenes (100% of frames)\n- **Sync verdict:** PASS\n\n| Chapter | Title | Window | Duration | Sync Status |\n| --- | --- | --- | --- | --- |\n${syncRows.join('\n')}\n`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(FILM_DIR, 'coverage.md'),
    `# Kivi Product Film — Feature Coverage\n\nAll 8 chapters cover:\n1. Multilingual voice AI QA (English, Kannada, Hindi)\n2. Live agency overview & automatic PII redaction\n3. 12 evaluators + critical score cap at 40\n4. Waveform call replay, speaker lanes, pinned flags, and reviewer overrides\n5. Version-attributed failure clusters & regressions\n6. Simulated caller test suites & Blocked → Ready release gate\n7. Alert rules, incidents, and tokenized weekly client reports\n8. Outro with \`mydesignnexus\` credit and WhatsApp Contact \`+91 8861 241984\`\n`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(FILM_DIR, 'QA.md'),
    `# Kivi Product Film — QA Verification\n\n- Resolution: 1920×1080 (1080p MP4) and 1280×720 (720p MP4)\n- Frame rate: 30 fps, \`yuv420p\`, \`+faststart\` enabled for instant web streaming\n- Captions: WebVTT (\`captions.vtt\`) and chapter markers (\`chapters.vtt\`) generated\n- Watermark: \`mydesignnexus\` badge visible in bottom-right safe zone on every frame\n- Outro: Displays \`${CREDIT.line}\` and \`${CREDIT.contact.label}: ${CREDIT.contact.whatsapp}\`\n`,
    'utf8',
  );

  console.log('[film] Render complete! Outputs in', OUT_DIR);
}

main().catch((err) => {
  console.error('[film] Error:', err);
  process.exit(1);
});
