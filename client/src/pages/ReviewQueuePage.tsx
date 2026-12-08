/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { CheckCircle2, ArrowRight, Volume2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useKiviAuth } from '../contexts/AuthContext';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, ScoreBadge, StatusPill } from '../components/kivi/CoreWidgets';
import { formatTimecode, formatLatency } from '../../../shared/domain';
import { toast } from 'sonner';

export default function ReviewQueuePage() {
  const qc = useQueryClient();
  const { selectedClientId } = useKiviAuth();
  const [onlyDisagreements, setOnlyDisagreements] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['review-queue', selectedClientId, onlyDisagreements],
    queryFn: () => {
      const p = new URLSearchParams();
      if (selectedClientId) p.set('clientId', String(selectedClientId));
      if (onlyDisagreements) p.set('disagreements', '1');
      return apiFetch<{ calls: any[] }>(`/api/v1/review-queue?${p.toString()}`);
    },
  });

  const markReviewed = useMutation({
    mutationFn: (callId: number) =>
      apiFetch(`/api/v1/calls/${callId}/reviewed`, { method: 'POST', json: {} }),
    onSuccess: () => {
      toast.success('Call marked as reviewed');
      qc.invalidateQueries({ queryKey: ['review-queue'] });
    },
    onError: (e: any) => toast.error(e.message || 'Could not update call'),
  });

  const rows = data?.calls ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Review Queue"
        description="Failing, borderline, and evaluator-disagreement calls waiting for human QA verification."
        actions={
          <label className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] type-body-sm text-[var(--ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDisagreements}
              onChange={(e) => setOnlyDisagreements(e.target.checked)}
              className="accent-[var(--primary)]"
            />
            Judge disagreements only
          </label>
        }
      />

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-20 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-20 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-20 rounded-[var(--radius-md)] bg-[var(--surface)]" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="Review queue is empty"
          description="Every flagged call in this scope has been reviewed by the QA team."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((c: any) => (
            <div
              key={c.id}
              className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap mb-1">
                  <Link
                    href={`/app/calls/${c.id}`}
                    className="type-h3 text-[var(--ink)] hover:text-[var(--primary)] inline-flex items-center gap-1.5"
                  >
                    <span className="tabular-nums text-[var(--ink-2)]">#{c.id}</span>
                    <span>{c.agentName || `Agent #${c.agentId}`}</span>
                    {c.recordingPath && <Volume2 className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />}
                  </Link>
                  <ScoreBadge score={c.score} band={c.band} size="sm" />
                  <StatusPill label={c.language?.toUpperCase() || 'EN'} tone="neutral" />
                </div>
                <div className="type-body-sm text-[var(--ink-2)] flex flex-wrap items-center gap-2">
                  <span>{c.intent || 'General enquiry'}</span>
                  <span>·</span>
                  <span className="tabular-nums">{formatTimecode(c.durationMs)}</span>
                  <span>·</span>
                  <span className="tabular-nums">p95 {formatLatency(c.latencyP95Ms)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => markReviewed.mutate(c.id)}
                  disabled={markReviewed.isPending}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm hover:border-[var(--good)]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--good)]" strokeWidth={1.5} />
                  Mark reviewed
                </button>
                <Link
                  href={`/app/calls/${c.id}`}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold hover:opacity-90"
                >
                  Open replay <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
