/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileBarChart2, Copy, ExternalLink, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, ScoreBadge } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

export default function ReportsPage() {
  const qc = useQueryClient();
  const [clientId, setClientId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: () => apiFetch<{ reports: any[] }>('/api/v1/reports'),
  });

  const { data: clientsData } = useQuery({
    queryKey: ['clients-reports'],
    queryFn: () => apiFetch<{ clients: any[] }>('/api/v1/clients'),
  });

  const generateReport = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/reports', {
        method: 'POST',
        json: { clientId: Number(clientId || clientsData?.clients?.[0]?.id) },
      }),
    onSuccess: () => {
      toast.success('Weekly reliability report generated');
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (e: any) => toast.error(e.message || 'Could not generate report'),
  });

  const reports = data?.reports ?? [];
  const clients = clientsData?.clients ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Client Reports"
        description="Weekly reliability summaries with tokenized read-only share links for agency clients."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
              aria-label="Select client for report"
            >
              {clients.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => generateReport.mutate()}
              disabled={generateReport.isPending || clients.length === 0}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {generateReport.isPending ? 'Generating…' : 'Generate weekly report'}
            </button>
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-28 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-28 rounded-[var(--radius-md)] bg-[var(--surface)]" />
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          title="No reports yet"
          description="Generate a weekly reliability report to share scores, clusters, and next steps with a client."
        />
      ) : (
        <div className="space-y-4">
          {reports.map((r: any) => {
            const sum = r.summaryJson ?? {};
            const sharePath = r.shareTokenDemo ? `/r/${r.shareTokenDemo}` : null;
            return (
              <div
                key={r.id}
                className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <FileBarChart2 className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />
                    <h3 className="type-h3 text-[var(--ink)]">{r.clientName || `Client #${r.clientId}`}</h3>
                    {sum.avgScore !== undefined && <ScoreBadge score={sum.avgScore} size="sm" />}
                  </div>
                  <p className="type-body-sm text-[var(--ink-2)]">{r.periodLabel}</p>
                  <div className="text-[12px] text-[var(--ink-2)] tabular-nums flex flex-wrap gap-3">
                    <span>{sum.totalCalls ?? 0} calls</span>
                    <span>·</span>
                    <span className="text-[var(--good)]">{sum.goodPct ?? 0}% good</span>
                    <span>·</span>
                    <span className="text-[var(--failing)]">{sum.failingPct ?? 0}% failing</span>
                    <span>·</span>
                    <span>{sum.incidentsCount ?? 0} incidents</span>
                  </div>
                </div>

                {sharePath && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}${sharePath}`);
                        toast.success('Public report link copied');
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm hover:border-[var(--primary)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy share link
                    </button>
                    <a
                      href={sharePath}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold"
                    >
                      Open report <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
