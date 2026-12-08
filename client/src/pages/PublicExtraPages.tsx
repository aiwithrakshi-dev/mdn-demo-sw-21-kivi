/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React from 'react';
import { Link, useRoute } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Play, Printer } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Credit, FloatingWhatsApp, KiviLogo, WhatsAppButton } from '../components/kivi/Credit';
import { KpiCard, ScoreBadge, StatusPill } from '../components/kivi/CoreWidgets';
import { formatPercent } from '../../../shared/domain';

const GUIDE_CHAPTERS = [
  { chapter: '02', eyebrow: 'CONNECT IN MINUTES', title: 'Bring in every call, any platform', desc: 'Signed webhooks, audio/transcript upload, and simulated adapters for Vapi, Retell, Twilio, and Exotel.' },
  { chapter: '03', eyebrow: 'EVERY CALL SCORED', title: 'A score for every conversation', desc: 'Twelve versioned checks with severity weights and a critical failure cap at 40.' },
  { chapter: '04', eyebrow: 'REPLAY & TRANSCRIPT', title: 'Jump straight to the moment it broke', desc: 'Speaker waveform lanes, pinned flags, latency chips, and redaction badges.' },
  { chapter: '05', eyebrow: 'FAILURE CLUSTERS', title: 'See patterns, not just calls', desc: 'Automatic clustering linked to the exact prompt release that introduced the spike.' },
  { chapter: '06', eyebrow: 'SIMULATED CALLERS', title: 'Test every release before customers do', desc: 'Guided replay packs and spec simulation with Ready/Blocked release verdicts.' },
  { chapter: '07', eyebrow: 'ALERTS & INCIDENTS', title: 'Know within minutes, not days', desc: 'Metric thresholds grouped into incidents with timelines, notes, and webhook notifications.' },
  { chapter: '08', eyebrow: 'CLIENT REPORTS', title: 'Reliability your clients can see', desc: 'Weekly PDF and shareable client reliability reports, redacted and private by default.' },
];

export function GuidesPage() {
  const { data } = useQuery({
    queryKey: ['public-videos'],
    queryFn: () =>
      apiFetch<{
        clips: Array<{ chapter: string; title: string; durationS: number; filePathsJson: { mp4_1080p?: string }; posterPath?: string }>;
      }>('/api/v1/public/videos'),
  });

  const clipMap = new Map((data?.clips ?? []).map((c) => [c.chapter, c]));

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <header className="h-16 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="max-w-[1200px] mx-auto h-full px-4 md:px-6 flex items-center justify-between">
          <Link href="/"><KiviLogo size="sm" showKannada /></Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="type-body-sm text-[var(--ink-2)] hover:text-[var(--ink)] inline-flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
            <Link href="/login" className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold inline-flex items-center">
              Try demo
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] mx-auto w-full px-4 md:px-6 py-12">
        <h1 className="type-h1 text-[var(--ink)]">Feature walkthrough clips</h1>
        <p className="type-body text-[var(--ink-2)] mt-1 mb-8">
          Short chapter clips from the Kivi product film, each covering one workflow end to end.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {GUIDE_CHAPTERS.map((g) => {
            const clip = clipMap.get(g.chapter);
            return (
              <article
                key={g.chapter}
                id={`chapter-${g.chapter}`}
                className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] overflow-hidden flex flex-col"
              >
                <div className="aspect-video bg-[var(--surface-2)] border-b border-[var(--line)] flex items-center justify-center relative">
                  {clip?.filePathsJson?.mp4_1080p ? (
                    <video controls playsInline preload="none" poster={clip.posterPath} className="w-full h-full object-contain bg-black">
                      <source src={clip.filePathsJson.mp4_1080p} type="video/mp4" />
                    </video>
                  ) : (
                    <div className="text-center p-6 flex flex-col items-center gap-2">
                      <span className="h-12 w-12 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] flex items-center justify-center">
                        <Play className="w-5 h-5" />
                      </span>
                      <span className="type-label text-[var(--ink-2)]">Chapter {g.chapter} / 08</span>
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <span className="type-label text-[var(--primary)]">{g.eyebrow}</span>
                  <h2 className="type-h3 text-[var(--ink)] mt-1">{g.title}</h2>
                  <p className="type-body-sm text-[var(--ink-2)] mt-1.5">{g.desc}</p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-12 p-6 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="type-h3 text-[var(--ink)]">Want a live walkthrough with your own voice agent?</h2>
            <p className="type-body-sm text-[var(--ink-2)] mt-0.5">Message us on WhatsApp and we will connect a test webhook together.</p>
          </div>
          <WhatsAppButton />
        </div>
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-6">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6"><Credit /></div>
      </footer>
      <FloatingWhatsApp />
    </div>
  );
}

/**
 * Shared Client Reliability Report (/r/:token)
 * Section 14.3: Small "Powered by Kivi · Design & developed by mydesignnexus" footer only; NO floating WhatsApp button.
 */
export function SharedReportPage() {
  const [, params] = useRoute('/r/:token');
  const { data, isLoading, error } = useQuery({
    queryKey: ['public-report', params?.token],
    queryFn: () =>
      apiFetch<{
        report: {
          id: number;
          periodLabel: string;
          clientName: string;
          agencyName: string;
          summary: {
            totalCalls: number;
            avgScore: number;
            goodPct: number;
            reviewPct: number;
            failingPct: number;
            topClusters: Array<{ title: string; count: number; tag: string }>;
            incidentsCount: number;
            resolvedIncidentsCount: number;
            nextSteps: string[];
          };
        };
      }>(`/api/v1/public/reports/${params?.token}`),
    enabled: Boolean(params?.token),
  });

  if (isLoading) {
    return <div className="min-h-screen bg-[var(--paper)] p-8 max-w-4xl mx-auto type-body text-[var(--ink-2)]">Loading reliability report...</div>;
  }

  if (error || !data?.report) {
    return (
      <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] p-8 max-w-2xl mx-auto flex flex-col gap-4">
        <h1 className="type-h1">Report not found</h1>
        <p className="type-body-sm text-[var(--ink-2)]">This shared reliability report link is invalid or has expired.</p>
        <div className="pt-4 border-t border-[var(--line)]"><Credit poweredByOnly /></div>
      </div>
    );
  }

  const r = data.report;

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] py-10 px-4">
      <div className="max-w-[920px] mx-auto flex flex-col gap-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--line)]">
          <div>
            <span className="type-label text-[var(--primary)]">{r.agencyName}</span>
            <h1 className="type-h1 text-[var(--ink)] mt-1">{r.clientName}</h1>
            <p className="type-body-sm text-[var(--ink-2)] mt-0.5">{r.periodLabel}</p>
          </div>
          <div className="flex items-center gap-3">
            <ScoreBadge score={r.summary.avgScore} size="lg" />
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] type-body-sm font-medium inline-flex items-center gap-2 print:hidden"
            >
              <Printer className="w-4 h-4" />
              Print / PDF
            </button>
          </div>
        </header>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <KpiCard label="Total calls" value={r.summary.totalCalls} />
          <KpiCard label="Good (80+)" value={formatPercent(r.summary.goodPct)} tone="good" />
          <KpiCard label="Needs review" value={formatPercent(r.summary.reviewPct)} tone="review" />
          <KpiCard label="Failing (<60)" value={formatPercent(r.summary.failingPct)} tone="failing" />
        </div>

        <section className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6">
          <h2 className="type-h2 text-[var(--ink)] mb-4">Top failure clusters</h2>
          <div className="flex flex-col gap-3">
            {r.summary.topClusters.map((c) => (
              <div key={c.title} className="p-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] flex items-center justify-between gap-3">
                <div>
                  <div className="type-body-sm font-semibold text-[var(--ink)]">{c.title}</div>
                  <div className="type-label text-[var(--ink-2)]">{c.tag.replace(/_/g, ' ')}</div>
                </div>
                <StatusPill label={`${c.count} calls`} tone="failing" />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6">
          <h2 className="type-h2 text-[var(--ink)] mb-3">Recommended next steps</h2>
          <ul className="flex flex-col gap-2.5">
            {r.summary.nextSteps.map((s) => (
              <li key={s} className="flex items-start gap-2.5 type-body-sm text-[var(--ink)]">
                <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="pt-6 border-t border-[var(--line)] flex items-center justify-between">
          <Credit poweredByOnly />
          <span className="type-body-sm text-[var(--ink-2)]">All transcripts redacted prior to storage</span>
        </footer>
      </div>
    </div>
  );
}

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <header className="h-16 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="max-w-[900px] mx-auto h-full px-4 flex items-center justify-between">
          <Link href="/"><KiviLogo size="sm" showKannada /></Link>
          <Link href="/" className="type-body-sm text-[var(--primary)]">Back to Kivi</Link>
        </div>
      </header>
      <main className="flex-1 max-w-[900px] mx-auto w-full px-4 py-12 flex flex-col gap-5">
        <h1 className="type-h1">{kind === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}</h1>
        {kind === 'privacy' ? (
          <>
            <p className="type-body text-[var(--ink-2)]">
              Kivi treats every voice recording and transcript as personal data. Phone numbers, emails, Luhn-checked payment card numbers, Verhoeff-checked Aadhaar-like numbers, bank accounts, IFSC codes, and OTPs are redacted automatically before storage.
            </p>
            <p className="type-body text-[var(--ink-2)]">
              Retention defaults to 30 days for audio and 180 days for redacted transcripts, configurable per organisation. Every audio playback is restricted by role and logged in the organisation audit trail.
            </p>
          </>
        ) : (
          <>
            <p className="type-body text-[var(--ink-2)]">
              Kivi is provided on a demo plan with no billing or payment processing. Simulated platform adapters (Vapi, Retell, Twilio, Exotel) and demo datasets are clearly labelled.
            </p>
            <p className="type-body text-[var(--ink-2)]">
              Organisations remain responsible for obtaining caller recording consent in accordance with applicable telecom and privacy regulations.
            </p>
          </>
        )}
      </main>
      <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-6">
        <div className="max-w-[900px] mx-auto px-4"><Credit /></div>
      </footer>
      <FloatingWhatsApp />
    </div>
  );
}
