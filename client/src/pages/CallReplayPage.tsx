/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, useLocation, Link } from 'wouter';
import {
  ArrowLeft,
  ShieldCheck,
  Trash2,
  FlaskConical,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Edit3,
  CalendarCheck,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useKiviAuth } from '../contexts/AuthContext';
import { AppShell } from '../components/kivi/AppShell';
import { WaveformPlayer, type PlayerFlag } from '../components/kivi/WaveformPlayer';
import { ScoreBadge, StatusPill } from '../components/kivi/CoreWidgets';
import {
  EVALUATOR_MAP,
  formatTimecode,
  formatLatency,
  hasPermission,
  bandLabel,
  type FailureTag,
  type ScoreBand,
} from '../../../shared/domain';
import { toast } from 'sonner';

export default function CallReplayPage() {
  const [, params] = useRoute('/app/calls/:id');
  const [, navigate] = useLocation();
  const { user } = useKiviAuth();
  const qc = useQueryClient();
  const callId = Number(params?.id);

  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [seekTarget, setSeekTarget] = useState<{ ms: number; nonce: number } | null>(null);
  const [overrideEval, setOverrideEval] = useState<any | null>(null);
  const [overrideVerdict, setOverrideVerdict] = useState<'pass' | 'warn' | 'fail'>('pass');
  const [overrideNote, setOverrideNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['call-detail', callId],
    queryFn: () => apiFetch<any>(`/api/v1/calls/${callId}`),
    enabled: Number.isFinite(callId) && callId > 0,
  });

  const submitOverride = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/v1/evaluations/${overrideEval.id}/override`, {
        method: 'POST',
        json: { verdict: overrideVerdict, note: overrideNote },
      }),
    onSuccess: () => {
      toast.success('Reviewer override saved & score updated');
      setOverrideEval(null);
      setOverrideNote('');
      qc.invalidateQueries({ queryKey: ['call-detail', callId] });
      qc.invalidateQueries({ queryKey: ['review-queue'] });
    },
    onError: (e: any) => toast.error(e.message || 'Override failed'),
  });

  const deleteCall = useMutation({
    mutationFn: () => apiFetch(`/api/v1/calls/${callId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Call and audio permanently deleted');
      navigate('/app/calls');
    },
    onError: (e: any) => toast.error(e.message || 'Delete failed'),
  });

  const canReview = hasPermission(user?.role, 'calls.label');
  const canDelete = hasPermission(user?.role, 'org.manage') || hasPermission(user?.role, 'agents.write');
  const canListenAudio = hasPermission(user?.role, 'audio.listen');

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-4 animate-pulse">
          <div className="h-14 rounded bg-[var(--surface)]" />
          <div className="h-44 rounded bg-[var(--surface)]" />
          <div className="h-80 rounded bg-[var(--surface)]" />
        </div>
      </AppShell>
    );
  }

  if (error || !data?.call) {
    return (
      <AppShell>
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-8 text-center">
          <p className="type-h3 text-[var(--ink)] mb-2">Call not found</p>
          <Link
            href="/app/calls"
            className="inline-flex items-center h-9 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] type-body-sm"
          >
            Back to calls
          </Link>
        </div>
      </AppShell>
    );
  }

  const { call, agent, version, turns = [], evaluations = [], bookings = [], overrides = [] } = data;
  const band = call.band as ScoreBand;

  const flags: PlayerFlag[] = evaluations
    .filter((ev: any) => ev.verdict !== 'pass')
    .map((ev: any) => {
      const turnIdx = ev.evidenceJson?.turnIdx ?? 0;
      const turn = turns.find((t: any) => t.idx === turnIdx) ?? turns[0];
      const meta = EVALUATOR_MAP[ev.evaluatorKey as FailureTag];
      return {
        id: ev.id,
        timeMs: turn?.startMs ?? 0,
        label: meta?.name || ev.evaluatorKey,
        severity: ev.severity as 'critical' | 'major' | 'minor',
      };
    });

  const audioUrl = call.recordingPath ? `/api/v1/calls/${call.id}/audio` : null;

  return (
    <AppShell>
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/app/calls"
            className="p-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="type-h2 text-[var(--ink)]">
                Call <span className="tabular-nums">#{call.id}</span> · {agent?.name || `Agent #${call.agentId}`}
              </h1>
              <ScoreBadge score={call.score} band={band} />
              <StatusPill
                label={bandLabel(band)}
                tone={band === 'good' ? 'good' : band === 'needs_review' ? 'review' : 'failing'}
              />
            </div>
            <div className="text-[12px] text-[var(--ink-2)] flex flex-wrap items-center gap-2 mt-1">
              <span>
                Version <strong className="font-mono text-[var(--ink)]">{version?.label || 'v1.0'}</strong>
              </span>
              <span>·</span>
              <span className="uppercase font-mono">{call.language}</span>
              <span>·</span>
              <span className="tabular-nums">{formatTimecode(call.durationMs)}</span>
              <span>·</span>
              <span>
                p95 <strong className="tabular-nums text-[var(--ink)]">{formatLatency(call.latencyP95Ms)}</strong>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[var(--good)]">
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} /> PII auto-redacted
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/app/tests?fromCall=${call.id}`}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)]"
          >
            <FlaskConical className="w-4 h-4" strokeWidth={1.5} />
            Create test scenario
          </Link>
          {canDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--failing)] type-body-sm font-medium hover:border-[var(--failing)]"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              Delete call
            </button>
          )}
        </div>
      </div>

      {/* Waveform Player */}
      <div className="mb-5">
        <WaveformPlayer
          audioUrl={audioUrl}
          durationMs={call.durationMs}
          turns={turns}
          flags={flags}
          canListenAudio={canListenAudio}
          seekToMs={seekTarget}
          onTimeUpdate={setCurrentTimeMs}
        />
      </div>

      {/* 2-Column Replay Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Synced Redacted Transcript */}
        <div className="lg:col-span-7 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="type-h3 text-[var(--ink)]">Synced transcript (redacted)</h2>
            <span className="text-[11px] tabular-nums text-[var(--ink-2)]">{turns.length} turns · Click any turn to seek</span>
          </div>
          <div className="space-y-3">
            {turns.map((t: any) => {
              const active = currentTimeMs >= t.startMs && currentTimeMs <= t.endMs;
              const isAgent = t.speaker === 'agent';
              return (
                <button
                  key={t.id || t.idx}
                  type="button"
                  onClick={() => setSeekTarget({ ms: t.startMs, nonce: Date.now() })}
                  className={`w-full text-left p-3.5 rounded-[var(--radius-md)] border transition-colors ${
                    active
                      ? 'border-[var(--primary)] bg-[var(--surface-2)]'
                      : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--primary)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <StatusPill label={isAgent ? 'Agent' : 'Caller'} tone={isAgent ? 'primary' : 'neutral'} />
                      <span className="text-[11px] tabular-nums font-mono text-[var(--ink-2)]">
                        {formatTimecode(t.startMs)} – {formatTimecode(t.endMs)}
                      </span>
                      {t.languageDetected && (
                        <span className="text-[10px] font-mono uppercase text-[var(--ink-2)] border border-[var(--line)] px-1 rounded">
                          {t.languageDetected}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] tabular-nums text-[var(--ink-2)]">
                      {t.latencyMs > 0 && (
                        <span style={{ color: t.latencyMs > 2500 ? 'var(--review)' : 'var(--ink-2)' }}>
                          {formatLatency(t.latencyMs)}
                        </span>
                      )}
                      <span>{Math.round((t.confidence ?? 0.94) * 100)}% ASR</span>
                    </div>
                  </div>
                  <p className="type-body-sm text-[var(--ink)] leading-relaxed">{t.textRedacted}</p>
                </button>
              );
            })}
          </div>

          {bookings.length > 0 && (
            <div className="mt-6 pt-5 border-t border-[var(--line)]">
              <div className="flex items-center gap-2 mb-3">
                <CalendarCheck className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />
                <h3 className="type-h3 text-[var(--ink)]">Bookings claimed on this call</h3>
              </div>
              <div className="space-y-2">
                {bookings.map((b: any) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="type-body-sm font-medium text-[var(--ink)]">
                        {b.service} · <span className="font-mono">{b.slotStart}</span>
                      </div>
                      {b.reason && <div className="text-[12px] text-[var(--failing)] mt-0.5">{b.reason}</div>}
                    </div>
                    <StatusPill label={b.valid ? 'Valid' : 'Invalid slot'} tone={b.valid ? 'good' : 'failing'} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: 12 Evaluators & Overrides */}
        <div className="lg:col-span-5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 h-fit">
          <div className="flex items-center justify-between mb-3">
            <h2 className="type-h3 text-[var(--ink)]">Evaluator checks</h2>
            <span className="text-[11px] text-[var(--ink-2)]">Critical failure caps score at 40</span>
          </div>
          <div className="space-y-2.5">
            {evaluations.map((ev: any) => {
              const meta = EVALUATOR_MAP[ev.evaluatorKey as FailureTag];
              const Icon = ev.verdict === 'pass' ? CheckCircle2 : ev.verdict === 'warn' ? AlertTriangle : XCircle;
              const color =
                ev.verdict === 'pass' ? 'var(--good)' : ev.verdict === 'warn' ? 'var(--review)' : 'var(--failing)';
              const evOverrides = overrides.filter((o: any) => o.evaluationId === ev.id);

              return (
                <div key={ev.id} className="p-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" style={{ color }} strokeWidth={1.75} />
                      <div className="min-w-0">
                        <div className="type-body-sm font-medium text-[var(--ink)]">
                          {meta?.name || ev.evaluatorKey}
                        </div>
                        <div className="text-[11px] text-[var(--ink-2)] flex items-center gap-1.5 mt-0.5">
                          <span className="uppercase">{ev.severity}</span>
                          <span>·</span>
                          <span className="tabular-nums">{ev.scoreImpact === 0 ? '0 pts' : `${ev.scoreImpact} pts`}</span>
                          <span>·</span>
                          <span className="capitalize">{ev.judge}</span>
                        </div>
                      </div>
                    </div>
                    {canReview && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideEval(ev);
                          setOverrideVerdict(ev.verdict === 'not_applicable' ? 'pass' : ev.verdict);
                          setOverrideNote('');
                        }}
                        className="text-[11px] text-[var(--ink-2)] hover:text-[var(--primary)] inline-flex items-center gap-1 shrink-0"
                      >
                        <Edit3 className="w-3 h-3" /> Override
                      </button>
                    )}
                  </div>
                  {ev.evidenceJson?.reason && (
                    <p className="text-[12px] text-[var(--ink-2)] mt-2 pl-6">{ev.evidenceJson.reason}</p>
                  )}
                  {ev.evidenceJson?.quote && (
                    <p className="text-[12px] italic text-[var(--ink-2)] mt-1 pl-3 border-l-2 border-[var(--line)] ml-6">
                      “{ev.evidenceJson.quote}”
                    </p>
                  )}
                  {evOverrides.length > 0 && (
                    <div className="mt-2 pl-6 text-[11px] text-[var(--primary)]">
                      Human override ({evOverrides[0].verdict}): {evOverrides[0].note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Override Modal */}
      {overrideEval && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 max-w-md w-full">
            <h3 className="type-h3 text-[var(--ink)] mb-1">Override evaluator verdict</h3>
            <p className="type-body-sm text-[var(--ink-2)] mb-4">
              {EVALUATOR_MAP[overrideEval.evaluatorKey as FailureTag]?.name || overrideEval.evaluatorKey} — logged to audit trail.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Verdict</label>
                <select
                  value={overrideVerdict}
                  onChange={(e) => setOverrideVerdict(e.target.value as any)}
                  className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                >
                  <option value="pass">Pass</option>
                  <option value="warn">Warn</option>
                  <option value="fail">Fail</option>
                </select>
              </div>
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Reviewer note</label>
                <textarea
                  value={overrideNote}
                  onChange={(e) => setOverrideNote(e.target.value)}
                  rows={3}
                  placeholder="Why are you overriding the automated verdict?"
                  className="p-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setOverrideEval(null)}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] type-body-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitOverride.isPending || !overrideNote.trim()}
                onClick={() => submitOverride.mutate()}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
              >
                {submitOverride.isPending ? 'Saving…' : 'Save override'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 max-w-md w-full">
            <h3 className="type-h3 text-[var(--ink)] mb-1">Delete call #{call.id}?</h3>
            <p className="type-body-sm text-[var(--ink-2)] mb-5">
              This permanently removes the transcript, evaluations, and audio recording from storage. This action is logged and cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] type-body-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteCall.isPending}
                onClick={() => deleteCall.mutate()}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--failing)] text-white type-body-sm font-semibold"
              >
                {deleteCall.isPending ? 'Deleting…' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
