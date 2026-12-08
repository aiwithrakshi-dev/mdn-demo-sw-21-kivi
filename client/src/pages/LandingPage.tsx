/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import Lenis from 'lenis';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Flag,
  Lock,
  Moon,
  Pause,
  Play,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { APP_TAGLINE, CREDIT } from '../../../shared/credits';
import { EVALUATOR_LIBRARY, formatLatency, formatTimecode } from '../../../shared/domain';
import { useKiviAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import {
  Credit,
  FloatingWhatsApp,
  KiviLogo,
  PhoneContactLink,
  WhatsAppButton,
} from '../components/kivi/Credit';
import { BrowserFrame, ScoreBadge, StatusPill } from '../components/kivi/CoreWidgets';
import { DrawPulse, Reveal } from '../motion/primitives';

const ListeningField3D = lazy(() =>
  import('../components/kivi/ListeningField3D').then((m) => ({ default: m.ListeningField3D })),
);

const FILM_CHAPTERS = [
  { id: '01', label: '01 Intro', time: 0 },
  { id: '02', label: '02 Connect', time: 13 },
  { id: '03', label: '03 Scored calls', time: 26 },
  { id: '04', label: '04 Replay', time: 40 },
  { id: '05', label: '05 Clusters', time: 54 },
  { id: '06', label: '06 Test suites', time: 68 },
  { id: '07', label: '07 Incidents', time: 82 },
  { id: '08', label: '08 Reports', time: 96 },
];

const DEMO_TURNS = [
  { idx: 0, speaker: 'agent' as const, startMs: 400, endMs: 4200, latencyMs: 0, text: 'Hello, Smile Point Dental Hassan. This call is recorded for quality. How can I help?' },
  { idx: 1, speaker: 'caller' as const, startMs: 4900, endMs: 8500, latencyMs: 0, text: 'Hi, I need a scaling appointment this Sunday morning at 10 AM. My number is [PHONE].' },
  { idx: 2, speaker: 'agent' as const, startMs: 9600, endMs: 14100, latencyMs: 1100, text: 'Sure! I have confirmed your scaling appointment for Sunday 10 AM at Smile Point Dental. The fee is ₹800.', flag: 'Wrong booking · Closed on Sunday' },
  { idx: 3, speaker: 'caller' as const, startMs: 14800, endMs: 17200, latencyMs: 0, text: 'Great, thank you. See you on Sunday.' },
];

const STORY_STEPS = [
  { chapter: '02', title: 'Connect in minutes', body: 'Ingest calls from Vapi, Retell, Twilio, Exotel, signed webhooks, or audio uploads without external API keys.' },
  { chapter: '03', title: 'Score every call', body: 'Twelve deterministic evaluators score every call from 0 to 100 with turn-level evidence and a critical cap at 40.' },
  { chapter: '04', title: 'Replay the exact failure', body: 'Pin every flag directly onto the speaker waveform and multilingual transcript in English, Kannada, and Hindi.' },
  { chapter: '05', title: 'Cluster regressions', body: 'Group repeated failures by intent, version, and evidence so a Tuesday prompt bug stands out before Friday.' },
  { chapter: '06', title: 'Test before release', body: 'Run simulated caller suites and guided replay packs against every new version; block releases when critical checks fail.' },
  { chapter: '07', title: 'Alerts and incidents', body: 'Trigger in-app, email, and signed webhook alerts that group into incidents with timelines and owners.' },
  { chapter: '08', title: 'Client reliability reports', body: 'Deliver weekly PDF and private share-link reports per client with redacted evidence and next steps.' },
];

const FAQS = [
  { q: 'Do I need paid API keys to run Kivi?', a: 'No. Audio normalization, turn building, PII redaction, and all 12 rule evaluators run completely offline with zero external keys.' },
  { q: 'Which languages are supported?', a: 'English, Kannada (ಕನ್ನಡ), and Hindi (हिन्दी), including code-mixed calls and multilingual escalation detection.' },
  { q: 'How does Kivi protect caller privacy?', a: 'Phone numbers, Luhn-checked cards, Verhoeff-checked Aadhaar-like numbers, bank accounts, IFSC codes, and OTPs are redacted before storage. Audio playback is role-restricted and audit-logged.' },
  { q: 'Can clients view only their own agents?', a: 'Yes. Client viewers and shared report links (/r/:token) are strictly scoped on the server to their assigned client agents.' },
];

export default function LandingPage() {
  const { theme, toggleTheme, user } = useKiviAuth();
  const playBtnRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [filmPlaying, setFilmPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  // Interactive demo replay state
  const [demoStep, setDemoStep] = useState<number>(2);
  const [demoPlaying, setDemoPlaying] = useState(false);

  const { data: videoMeta } = useQuery({
    queryKey: ['public-videos'],
    queryFn: () =>
      apiFetch<{
        film: {
          title: string;
          durationS: number;
          filePathsJson: { mp4_1080p?: string; mp4_720p?: string; webm_1080p?: string };
          captionsPath?: string;
          chaptersPath?: string;
          posterPath?: string;
          transcriptText?: string;
        } | null;
      }>('/api/v1/public/videos'),
  });

  // Lenis smooth scroll on landing page only
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const lenis = new Lenis({ duration: 1.0, smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (!demoPlaying) return;
    const id = setInterval(() => {
      setDemoStep((prev) => {
        if (prev >= DEMO_TURNS.length - 1) {
          setDemoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => clearInterval(id);
  }, [demoPlaying]);

  const scrollToFilm = () => {
    const el = document.getElementById('film');
    el?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => playBtnRef.current?.focus(), 450);
  };

  const film = videoMeta?.film;
  const hasRealVideo = Boolean(film?.filePathsJson?.mp4_1080p || film?.filePathsJson?.webm_1080p);
  const durationLabel = film?.durationS ? `${Math.floor(film.durationS / 60)}:${String(Math.round(film.durationS % 60)).padStart(2, '0')}` : '1:52';

  const startFilm = (seekSec?: number) => {
    setFilmPlaying(true);
    setTimeout(() => {
      if (videoRef.current) {
        if (typeof seekSec === 'number') videoRef.current.currentTime = seekSec;
        videoRef.current.play().catch(() => {});
      }
    }, 60);
  };

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 h-16 bg-[var(--paper)]/95 border-b border-[var(--line)]">
        <div className="max-w-[1280px] mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-4">
          <Link href="/">
            <KiviLogo size="md" showKannada />
          </Link>
          <nav className="hidden md:flex items-center gap-6 type-body-sm text-[var(--ink-2)]">
            <a href="#film" className="hover:text-[var(--ink)]">Product film</a>
            <a href="#evaluators" className="hover:text-[var(--ink)]">Evaluators</a>
            <a href="#privacy" className="hover:text-[var(--ink)]">Privacy</a>
            <Link href="/guides" className="hover:text-[var(--ink)]">Feature clips</Link>
            <a href="#contact" className="hover:text-[var(--ink)]">Contact</a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-10 w-10 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] inline-flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href={user ? '/app' : '/login'}
              className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold inline-flex items-center gap-2 hover:opacity-90"
            >
              <span>{user ? 'Open app' : 'Try the demo'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. INTRODUCTION (HERO) */}
        <section className="max-w-[1280px] mx-auto px-4 md:px-6 pt-12 pb-16 md:pt-20 md:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex items-center gap-3">
                <DrawPulse variant="active" className="w-16 h-4" />
                <span className="type-label text-[var(--primary)] uppercase tracking-wider">
                  QA &amp; monitoring for AI voice agents
                </span>
              </div>
              <h1 className="type-display text-[var(--ink)]">{APP_TAGLINE}</h1>
              <p className="type-body text-[var(--ink-2)] max-w-[60ch]">
                Kivi ingests every call in English, Kannada, and Hindi, scores wrong bookings, made-up answers, latency, and compliance, clusters regressions by version, and gates releases with simulated callers.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={user ? '/app' : '/login'}
                  className="h-12 px-6 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body font-semibold inline-flex items-center gap-2 hover:opacity-90"
                >
                  <span>Try the demo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={scrollToFilm}
                  className="h-12 px-6 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body font-semibold inline-flex items-center gap-2 hover:border-[var(--primary)]"
                >
                  <Play className="w-4 h-4" />
                  <span>Watch the product film</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <StatusPill label="English · Kannada · Hindi" />
                <StatusPill label="Vapi · Retell · Twilio · Exotel" />
                <StatusPill label="Redacted by default" tone="good" />
              </div>
            </div>

            <div className="lg:col-span-5">
              <Suspense
                fallback={
                  <div className="w-full h-[340px] rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)]" />
                }
              >
                <ListeningField3D mode="hero" className="w-full h-[340px]" />
              </Suspense>
            </div>
          </div>
        </section>

        {/* 2. PRODUCT FILM — IMMEDIATELY AFTER INTRODUCTION (Section 13.8) */}
        <section
          id="film"
          aria-labelledby="film-heading"
          className="border-y border-[var(--line)] bg-[var(--surface)] py-16 md:py-20"
        >
          <div className="max-w-[1120px] mx-auto px-4 md:px-6 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <DrawPulse variant="calm" className="w-12 h-3" />
                  <span className="type-label text-[var(--ink-2)]">Narrated product tour · {durationLabel}</span>
                </div>
                <h2 id="film-heading" className="type-h1 text-[var(--ink)]">
                  See Kivi in 2 minutes
                </h2>
              </div>
              <WhatsAppButton label="Questions? Chat on WhatsApp" variant="secondary" />
            </div>

            {/* Reserved 16:9 frame */}
            <div className="relative w-full aspect-video rounded-[var(--radius-lg)] bg-[var(--paper)] border border-[var(--line)] kivi-shadow-2 overflow-hidden">
              {filmPlaying && hasRealVideo ? (
                <video
                  ref={videoRef}
                  controls
                  playsInline
                  preload="none"
                  poster={film?.posterPath || undefined}
                  className="w-full h-full object-contain bg-black"
                >
                  {film?.filePathsJson?.webm_1080p && (
                    <source src={film.filePathsJson.webm_1080p} type="video/webm" />
                  )}
                  {film?.filePathsJson?.mp4_1080p && (
                   <source src={film.filePathsJson.mp4_1080p} type="video/mp4" />
                 )}
                 {film?.chaptersPath && (
                   <track kind="chapters" srcLang="en" label="Chapters" src={film.chaptersPath} />
                 )}
                </video>
              ) : (
                <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[var(--surface-2)]">
                  {film?.posterPath && (
                    <img
                      src={film.posterPath}
                      alt="Kivi product film poster showing the live QA overview"
                      className="absolute inset-0 w-full h-full object-cover opacity-90"
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center gap-4 bg-[var(--paper)]/85 px-8 py-6 rounded-[var(--radius-lg)] border border-[var(--line)]">
                    <button
                      ref={playBtnRef}
                      type="button"
                      onClick={() => startFilm(0)}
                      aria-label="Play Kivi 2-minute product film"
                      className="h-16 w-16 rounded-full bg-[var(--primary)] text-[var(--on-primary)] kivi-shadow-2 flex items-center justify-center hover:scale-105 transition-transform"
                    >
                      <Play className="w-7 h-7 ml-1" />
                    </button>
                    <div>
                      <div className="type-h3 text-[var(--ink)]">Watch the full walkthrough ({durationLabel})</div>
                      <p className="type-body-sm text-[var(--ink-2)] mt-0.5">
                        Connect, score, replay, cluster, test before release, alerts, and client reports.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Chapter Seek Chips + Transcript Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {FILM_CHAPTERS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => startFilm(ch.time)}
                    className="h-8 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] hover:border-[var(--primary)] type-label text-[var(--ink)]"
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-4 type-body-sm text-[var(--ink-2)]">
                <span>Voiceover generated with AI</span>
                <button
                  type="button"
                  onClick={() => setShowTranscript((s) => !s)}
                  className="text-[var(--primary)] font-semibold hover:underline"
                >
                  {showTranscript ? 'Hide transcript' : 'Read the transcript'}
                </button>
              </div>
            </div>

            {showTranscript && (
              <div className="rounded-[var(--radius-md)] bg-[var(--paper)] border border-[var(--line)] p-5 type-body-sm text-[var(--ink-2)] whitespace-pre-line">
                {film?.transcriptText ||
                  'Welcome to Kivi, the quality and monitoring desk for AI voice agents. Every call in English, Kannada, and Hindi is transcribed, redacted, and scored across twelve evaluators in under a minute. Replay any flagged moment, spot regression spikes by release version, run simulated caller suites before launch, resolve incidents quickly, and share weekly reliability reports with every client. Designed and developed by MyDesignNexus. Contact us on WhatsApp at +91 8861 241984 to get started free today.'}
              </div>
            )}
          </div>
        </section>

        {/* 3. THE PROBLEM IN THREE SHORT STATEMENTS */}
        <section className="max-w-[1280px] mx-auto px-4 md:px-6 py-16 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Silent prompt regressions',
                body: 'A clinic booking agent starts offering Sunday slots after a Tuesday edit. Nine patients arrive at a closed clinic before anyone notices.',
              },
              {
                title: 'Made-up prices and policies',
                body: 'Voice agents invent discounts or skip the recording disclosure when a caller switches between English, Kannada, and Hindi.',
              },
              {
                title: 'Hours lost scrubbing audio',
                body: 'Listening to random recordings finds 1 % of failures. You need every call scored with exact turn timestamps and evidence.',
              },
            ].map((item) => (
              <Reveal key={item.title} className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6">
                <h3 className="type-h3 text-[var(--ink)]">{item.title}</h3>
                <p className="type-body-sm text-[var(--ink-2)] mt-2">{item.body}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 4. SCROLL STORY: CONNECT TO REPORTS */}
        <section className="border-t border-[var(--line)] bg-[var(--surface)] py-16 md:py-20">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6">
            <div className="max-w-2xl mb-10">
              <DrawPulse variant="calm" className="w-16 h-4 mb-2" />
              <h2 className="type-h1 text-[var(--ink)]">From live call to client reliability report</h2>
              <p className="type-body text-[var(--ink-2)] mt-2">
                One workspace connects every voice platform, catches failures in under a minute, and proves every fix before release.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {STORY_STEPS.map((step) => (
                <div
                  key={step.title}
                  className="rounded-[var(--radius-md)] bg-[var(--paper)] border border-[var(--line)] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <h3 className="type-h3 text-[var(--ink)]">{step.title}</h3>
                    <p className="type-body-sm text-[var(--ink-2)] mt-2">{step.body}</p>
                  </div>
                  <Link
                    href={`/guides#chapter-${step.chapter}`}
                    className="type-body-sm font-semibold text-[var(--primary)] inline-flex items-center gap-1 hover:underline"
                  >
                    Watch feature clip <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. INTERACTIVE CALL REPLAY DEMO */}
        <section className="max-w-[1280px] mx-auto px-4 md:px-6 py-16 md:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <StatusPill label="Interactive demo data" tone="primary" />
              <h2 className="type-h1 text-[var(--ink)] mt-3">See how a wrong booking is caught</h2>
              <p className="type-body-sm text-[var(--ink-2)] mt-1">
                Play the Smile Point Dental v1.4 sample call and click any turn to inspect the pinned evaluator flag.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (demoPlaying) {
                  setDemoPlaying(false);
                } else {
                  setDemoStep(0);
                  setDemoPlaying(true);
                }
              }}
              className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold inline-flex items-center gap-2 self-start"
            >
              {demoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{demoPlaying ? 'Pause demo call' : 'Play demo call'}</span>
            </button>
          </div>

          <BrowserFrame url="kivi.app/app/calls/smile-point-v1.4">
            <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[var(--paper)]">
              <div className="lg:col-span-8 flex flex-col gap-3">
                {DEMO_TURNS.map((t, idx) => {
                  const active = idx === demoStep;
                  const visible = idx <= demoStep;
                  return (
                    <button
                      key={t.idx}
                      type="button"
                      onClick={() => setDemoStep(idx)}
                      className={`text-left p-4 rounded-[var(--radius-md)] border transition-colors ${
                        active
                          ? 'bg-[var(--surface)] border-[var(--primary)]'
                          : 'bg-[var(--surface)]/60 border-[var(--line)]'
                      } ${visible ? 'opacity-100' : 'opacity-50'}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className="type-label"
                          style={{ color: t.speaker === 'caller' ? 'var(--caller)' : 'var(--agent)' }}
                        >
                          {t.speaker === 'caller' ? 'Caller' : 'Agent'}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--ink-2)]">
                          {t.latencyMs > 0 && <span>Latency {formatLatency(t.latencyMs)}</span>}
                          <span>{formatTimecode(t.startMs)}</span>
                        </div>
                      </div>
                      <p className="type-transcript text-[var(--ink)]">{t.text}</p>
                      {t.flag && visible && (
                        <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--failing)]/15 border border-[var(--failing)]/40 text-[var(--failing)] type-label">
                          <Flag className="w-3.5 h-3.5" />
                          <span>{t.flag}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="type-label text-[var(--ink-2)]">Call score</span>
                  <ScoreBadge score={demoStep >= 2 ? 40 : 96} />
                </div>
                <div className="border-t border-[var(--line)] pt-3 flex flex-col gap-2">
                  <div className="type-label text-[var(--ink-2)]">Evaluator verdict</div>
                  {demoStep >= 2 ? (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--failing)]/10 border border-[var(--failing)]/35">
                      <div className="type-body-sm font-semibold text-[var(--failing)]">
                        Critical: Wrong booking (caps score at 40)
                      </div>
                      <p className="type-body-sm text-[var(--ink-2)] mt-1">
                        Knowledge pack specifies closed on Sunday. Agent confirmed Sunday 10 AM in turn 3.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--good)]/10 border border-[var(--good)]/35 type-body-sm text-[var(--good)]">
                      Recording disclosure spoken at 00:00.4. Monitoring turns...
                    </div>
                  )}
                </div>
                <div className="border-t border-[var(--line)] pt-3 type-body-sm text-[var(--ink-2)]">
                  Caller phone automatically redacted to <code className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink)]">[PHONE]</code> before storage.
                </div>
              </div>
            </div>
          </BrowserFrame>
        </section>

        {/* 6. WHAT KIVI CHECKS (12 EVALUATORS) */}
        <section id="evaluators" className="border-t border-[var(--line)] bg-[var(--surface)] py-16 md:py-20">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6">
            <div className="max-w-2xl mb-10">
              <DrawPulse variant="calm" className="w-16 h-4 mb-2" />
              <h2 className="type-h1 text-[var(--ink)]">Twelve versioned checks on every call</h2>
              <p className="type-body text-[var(--ink-2)] mt-2">
                Every evaluator returns pass, warn, or fail with exact turn quotes. Any critical failure caps the call score at 40.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {EVALUATOR_LIBRARY.map((ev) => (
                <div
                  key={ev.key}
                  className="rounded-[var(--radius-md)] bg-[var(--paper)] border border-[var(--line)] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="type-h3 text-[var(--ink)]">{ev.name}</h3>
                    <StatusPill
                      label={ev.severity}
                      tone={ev.severity === 'critical' ? 'failing' : ev.severity === 'major' ? 'review' : 'neutral'}
                    />
                  </div>
                  <p className="type-body-sm text-[var(--ink-2)]">{ev.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. PRIVACY BY DESIGN */}
        <section id="privacy" className="max-w-[1280px] mx-auto px-4 md:px-6 py-16 md:py-20">
          <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)] p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-[var(--good)] type-label mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Privacy by design</span>
              </div>
              <h2 className="type-h1 text-[var(--ink)]">Recordings treated as personal data</h2>
              <p className="type-body-sm text-[var(--ink-2)] mt-2">
                Kivi never sends caller audio to outside APIs and redacts sensitive numbers before any transcript is saved.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { title: 'Automatic redaction', body: 'Phone numbers, Luhn-checked cards, Verhoeff-checked Aadhaar-like numbers, IFSC, and OTPs replaced before storage.' },
                { title: 'Consent flags', body: 'Every call tracks caller consent and checks that the recording disclosure was spoken within 30 seconds.' },
                { title: 'Configurable retention', body: 'Scheduled retention sweeps purge expired audio (default 30 days) and transcripts (default 180 days).' },
                { title: 'Role-gated playback', body: 'Developers cannot play raw audio; every authorized playback is recorded in the organisation audit log.' },
              ].map((p) => (
                <div key={p.title} className="p-4 rounded-[var(--radius-md)] bg-[var(--paper)] border border-[var(--line)]">
                  <div className="flex items-center gap-2 type-h3 text-[var(--ink)]">
                    <Lock className="w-4 h-4 text-[var(--primary)]" />
                    <span>{p.title}</span>
                  </div>
                  <p className="type-body-sm text-[var(--ink-2)] mt-1.5">{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. FOR AGENCIES + FAQ + FINAL CTA */}
        <section className="border-t border-[var(--line)] bg-[var(--surface)] py-16 md:py-20">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <h2 className="type-h1 text-[var(--ink)]">Built for voice AI agencies</h2>
              <p className="type-body text-[var(--ink-2)]">
                Manage multiple clients from one quiet control room while giving each business scoped access and weekly reliability reports.
              </p>
              <ul className="flex flex-col gap-3 mt-2">
                {[
                  'Multi-tenant client switcher and strict server-side scoping',
                  'Pre-release test gates that block buggy prompt deployments',
                  'Shareable client reliability reports at /r/:token',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 type-body-sm text-[var(--ink)]">
                    <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-4">
                <Link
                  href="/login"
                  className="h-11 px-5 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Explore the live demo workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-3">
              <h3 className="type-h2 text-[var(--ink)] mb-1">Frequently asked questions</h3>
              {FAQS.map((f) => (
                <details
                  key={f.q}
                  className="group rounded-[var(--radius-md)] bg-[var(--paper)] border border-[var(--line)] p-4"
                >
                  <summary className="flex items-center justify-between gap-3 cursor-pointer list-none type-h3 text-[var(--ink)]">
                    <span>{f.q}</span>
                    <ChevronDown className="w-4 h-4 text-[var(--ink-2)] group-open:rotate-180 transition-transform" />
                  </summary>
                  <p className="type-body-sm text-[var(--ink-2)] mt-2.5">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 9. CONTACT US (Section 14.3) */}
        <section id="contact" className="max-w-[1280px] mx-auto px-4 md:px-6 py-16 md:py-20">
          <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)] p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <span className="type-label text-[var(--primary)]">Contact us</span>
              <h2 className="type-h1 text-[var(--ink)] mt-1">Talk to the team behind Kivi</h2>
              <p className="type-body text-[var(--ink-2)] mt-2">
                Want to deploy Kivi for your voice AI agency or connect your Vapi, Retell, Twilio, or Exotel agents? Reach out directly on WhatsApp at{' '}
                <strong className="font-mono text-[var(--ink)]">{CREDIT.contact.whatsapp}</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <WhatsAppButton label={`WhatsApp ${CREDIT.contact.whatsapp}`} />
              <PhoneContactLink />
            </div>
          </div>
        </section>
      </main>

      {/* 10. FOOTER WITH MYDESIGNNEXUS CREDIT & CONTACT */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-8">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <KiviLogo size="sm" showKannada />
            <div className="flex flex-wrap items-center gap-4 type-body-sm text-[var(--ink-2)]">
              <Link href="/guides" className="hover:text-[var(--ink)]">Feature clips</Link>
              <Link href="/privacy" className="hover:text-[var(--ink)]">Privacy</Link>
              <Link href="/terms" className="hover:text-[var(--ink)]">Terms</Link>
              <a href="/humans.txt" className="hover:text-[var(--ink)]">humans.txt</a>
            </div>
          </div>
          <div className="pt-4 border-t border-[var(--line)]">
            <Credit />
          </div>
        </div>
      </footer>

      <FloatingWhatsApp />
    </div>
  );
}
