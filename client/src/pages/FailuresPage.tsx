/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { ArrowRight, Flame } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useKiviAuth } from '../contexts/AuthContext';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, StatusPill } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

export default function FailuresPage() {
  const qc = useQueryClient();
  const { selectedClientId } = useKiviAuth();
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['clusters', selectedClientId, statusFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (selectedClientId) p.set('clientId', String(selectedClientId));
      if (statusFilter) p.set('status', statusFilter);
      return apiFetch<{ clusters: any[] }>(`/api/v1/clusters?${p.toString()}`);
    },
  });

  const updateCluster = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiFetch(`/api/v1/clusters/${id}`, { method: 'PATCH', json: { status } }),
    onSuccess: () => {
      toast.success('Cluster status updated');
      qc.invalidateQueries({ queryKey: ['clusters'] });
    },
    onError: (e: any) => toast.error(e.message || 'Update failed'),
  });

  const clusters = data?.clusters ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Failures & Regressions"
        description="Automatically grouped failure patterns attributed to specific agent versions and prompt releases."
        pulseVariant={clusters.some((c: any) => c.isSpike) ? 'alert' : 'calm'}
        actions={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
            aria-label="Filter clusters by status"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="fixed">Fixed</option>
          </select>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <div className="h-44 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-44 rounded-[var(--radius-md)] bg-[var(--surface)]" />
        </div>
      ) : clusters.length === 0 ? (
        <EmptyState
          title="No failure clusters"
          description="No grouped failures match the selected filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clusters.map((cl: any) => (
            <div
              key={cl.id}
              className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusPill
                      label={cl.severity}
                      tone={cl.severity === 'critical' ? 'failing' : 'review'}
                    />
                    {cl.isSpike && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--failing)]/15 text-[var(--failing)]">
                        <Flame className="w-3 h-3" /> Regression spike
                      </span>
                    )}
                  </div>
                  <span className="tabular-nums text-[14px] font-semibold text-[var(--ink)]">
                    {cl.count} calls
                  </span>
                </div>

                <h3 className="type-h3 text-[var(--ink)] mb-1.5">{cl.title}</h3>
                <p className="type-body-sm text-[var(--ink-2)] leading-relaxed mb-3">{cl.summary}</p>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-2)]">
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] font-mono">
                    tag: {cl.tag}
                  </span>
                  {cl.agentName && (
                    <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)]">
                      {cl.agentName}
                    </span>
                  )}
                  {cl.versionLabel && (
                    <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] font-mono">
                      introduced in {cl.versionLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="type-label text-[var(--ink-2)]">Status:</span>
                  <select
                    value={cl.status}
                    onChange={(e) => updateCluster.mutate({ id: cl.id, status: e.target.value })}
                    className="h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] text-[12px]"
                  >
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="fixed">Fixed</option>
                  </select>
                </div>
                <Link
                  href={`/app/calls?tag=${cl.tag}`}
                  className="type-body-sm font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                >
                  Inspect calls <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
