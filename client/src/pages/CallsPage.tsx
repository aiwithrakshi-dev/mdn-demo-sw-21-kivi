/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Search, Radio, Upload, Volume2, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useKiviAuth } from '../contexts/AuthContext';
import { AppShell } from '../components/kivi/AppShell';
import {
  ScoreBadge,
  StatusPill,
  PageHeader,
  EmptyState,
} from '../components/kivi/CoreWidgets';
import { formatTimecode, formatLatency, bandLabel, type ScoreBand } from '../../../shared/domain';
import { toast } from 'sonner';

function relativeTime(iso?: string | Date | null): string {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function CallsPage() {
  const qc = useQueryClient();
  const { selectedClientId } = useKiviAuth();
  const [agentId, setAgentId] = useState('');
  const [band, setBand] = useState('');
  const [language, setLanguage] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (selectedClientId) params.set('clientId', String(selectedClientId));
  if (agentId) params.set('agentId', agentId);
  if (band) params.set('band', band);
  if (language) params.set('language', language);
  if (q.trim()) params.set('q', q.trim());
  params.set('page', String(page));
  params.set('limit', '25');

  const { data, isLoading } = useQuery({
    queryKey: ['calls', params.toString()],
    queryFn: () =>
      apiFetch<{ calls: any[]; total: number; page: number; totalPages: number }>(
        `/api/v1/calls?${params.toString()}`,
      ),
  });

  const { data: agentsData } = useQuery({
    queryKey: ['agents-filter'],
    queryFn: () => apiFetch<{ agents: any[] }>('/api/v1/agents'),
  });

  const simulateCall = useMutation({
    mutationFn: async () => {
      const targetId = agentId ? Number(agentId) : agentsData?.agents?.[0]?.id;
      if (!targetId) throw new Error('No agent available');
      return apiFetch(`/api/v1/agents/${targetId}/webhook/demo-event`, {
        method: 'POST',
        json: { scenario: 'random' },
      });
    },
    onSuccess: () => {
      toast.success('Simulated webhook call ingested & evaluated');
      qc.invalidateQueries({ queryKey: ['calls'] });
    },
    onError: (e: any) => toast.error(e.message || 'Simulation failed'),
  });

  const rows = data?.calls ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <AppShell>
      <PageHeader
        title="Calls"
        description={`${total.toLocaleString('en-IN')} monitored voice calls with redacted transcripts, 12-evaluator scores, and replay audio.`}
        actions={
          <>
            <button
              type="button"
              onClick={() => simulateCall.mutate()}
              disabled={simulateCall.isPending}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)]"
            >
              <Radio className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />
              <span>{simulateCall.isPending ? 'Simulating…' : 'Simulate call'}</span>
              <StatusPill label="Simulated" tone="neutral" />
            </button>
            <Link
              href="/app/upload"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold hover:opacity-90"
            >
              <Upload className="w-4 h-4" strokeWidth={1.75} />
              Upload recording
            </Link>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-3.5 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--ink-2)] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search intent, external ID, or failure…"
            className="h-10 pl-9 pr-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm focus:outline-none focus:border-[var(--primary)]"
          />
        </div>
        <select
          value={agentId}
          onChange={(e) => {
            setAgentId(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm min-w-[170px]"
          aria-label="Filter by agent"
        >
          <option value="">All agents</option>
          {(agentsData?.agents ?? []).map((a: any) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          value={band}
          onChange={(e) => {
            setBand(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
          aria-label="Filter by score band"
        >
          <option value="">All bands</option>
          <option value="good">Good (80–100)</option>
          <option value="needs_review">Needs review (60–79)</option>
          <option value="failing">Failing (0–59)</option>
        </select>
        <select
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
          aria-label="Filter by language"
        >
          <option value="">All languages</option>
          <option value="en">English (EN)</option>
          <option value="kn">Kannada (KN)</option>
          <option value="hi">Hindi (HI)</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-2.5 animate-pulse">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-12 rounded bg-[var(--surface-2)]" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No matching calls"
              description="Try clearing a filter or ingest a new call via Upload or Simulate."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left type-body-sm">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--surface-2)] type-label text-[var(--ink-2)]">
                  <th className="py-2.5 px-4 font-medium">Call / Agent</th>
                  <th className="py-2.5 px-3 font-medium">Intent</th>
                  <th className="py-2.5 px-3 font-medium">Lang</th>
                  <th className="py-2.5 px-3 font-medium text-right">Duration</th>
                  <th className="py-2.5 px-3 font-medium text-right">p95 Latency</th>
                  <th className="py-2.5 px-3 font-medium text-right">Score</th>
                  <th className="py-2.5 px-3 font-medium">Band</th>
                  <th className="py-2.5 px-4 font-medium text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rows.map((c: any) => {
                  const b = c.band as ScoreBand;
                  return (
                    <tr key={c.id} className="hover:bg-[var(--surface-2)] transition-colors">
                      <td className="py-2.5 px-4">
                        <Link href={`/app/calls/${c.id}`} className="group block">
                          <div className="font-medium text-[var(--ink)] group-hover:text-[var(--primary)] flex items-center gap-1.5">
                            <span className="tabular-nums text-[var(--ink-2)]">#{c.id}</span>
                            <span>{c.agentName || `Agent #${c.agentId}`}</span>
                            {c.recordingPath && (
                              <span title="Audio recording available">
                                <Volume2 className="w-3.5 h-3.5 text-[var(--primary)]" strokeWidth={1.5} />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--ink-2)] flex items-center gap-1.5">
                            <span className="font-mono">{c.versionLabel || 'v1.0'}</span>
                            <span>·</span>
                            <span className="capitalize">{c.source}</span>
                          </div>
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--ink-2)] max-w-[200px] truncate">{c.intent || 'General'}</td>
                      <td className="py-2.5 px-3 uppercase font-mono text-[12px] text-[var(--ink-2)]">{c.language}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ink-2)]">{formatTimecode(c.durationMs)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ink-2)]">{formatLatency(c.latencyP95Ms)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <ScoreBadge score={c.score} band={b} size="sm" />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusPill
                          label={bandLabel(b)}
                          tone={b === 'good' ? 'good' : b === 'needs_review' ? 'review' : 'failing'}
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right text-[12px] text-[var(--ink-2)] whitespace-nowrap tabular-nums">
                        {relativeTime(c.startedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--line)] flex items-center justify-between text-[12px] text-[var(--ink-2)]">
            <span>
              Page <strong className="text-[var(--ink)] tabular-nums">{page}</strong> of{' '}
              <strong className="text-[var(--ink)] tabular-nums">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] disabled:opacity-40 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] disabled:opacity-40 inline-flex items-center gap-1"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
