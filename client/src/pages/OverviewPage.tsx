/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  AlertTriangle,
  Upload,
  FlaskConical,
  Radio,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useKiviAuth } from '../contexts/AuthContext';
import { AppShell } from '../components/kivi/AppShell';
import {
  ScoreBadge,
  StatusPill,
  KpiCard,
  PageHeader,
  EmptyState,
} from '../components/kivi/CoreWidgets';
import { formatTimecode, formatLatency, bandLabel, scoreToBand } from '../../../shared/domain';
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

export default function OverviewPage() {
  const qc = useQueryClient();
  const { selectedClientId, dateRangeDays } = useKiviAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['overview', selectedClientId, dateRangeDays],
    queryFn: () => {
      const p = new URLSearchParams();
      if (selectedClientId) p.set('clientId', String(selectedClientId));
      if (dateRangeDays) p.set('days', String(dateRangeDays));
      return apiFetch<any>(`/api/v1/overview?${p.toString()}`);
    },
  });

  const { data: agentsData } = useQuery({
    queryKey: ['agents-mini'],
    queryFn: () => apiFetch<{ agents: any[] }>('/api/v1/agents'),
  });

  const simulateCall = useMutation({
    mutationFn: async () => {
      const firstAgent = agentsData?.agents?.[0];
      if (!firstAgent) throw new Error('No agent available');
      return apiFetch<any>(`/api/v1/agents/${firstAgent.id}/webhook/demo-event`, {
        method: 'POST',
        json: { scenario: 'random' },
      });
    },
    onSuccess: (res: any) => {
      toast.success(`Simulated call ingested — Score ${res.score ?? 'computed'}`);
      qc.invalidateQueries({ queryKey: ['overview'] });
      qc.invalidateQueries({ queryKey: ['calls'] });
    },
    onError: (e: any) => toast.error(e.message || 'Simulation failed'),
  });

  const kpis = data?.kpis ?? { totalCalls: 0, avgScore: 0, criticalCount: 0, medianLatencyMs: 0 };
  const trend = data?.trend ?? [];
  const attention = data?.needsAttention ?? [];
  const versions = data?.versionHealth ?? [];
  const openIncidents = data?.openIncidents ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Overview"
        description="Live reliability posture across all monitored voice agents, recent regressions, and calls needing attention."
        pulseVariant={openIncidents.length > 0 ? 'alert' : 'calm'}
        actions={
          <>
            <button
              type="button"
              onClick={() => simulateCall.mutate()}
              disabled={simulateCall.isPending}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)]"
            >
              <Radio className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />
              <span>{simulateCall.isPending ? 'Ingesting…' : 'Simulate live call'}</span>
              <StatusPill label="Simulated" tone="neutral" />
            </button>
            <Link
              href="/app/upload"
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)]"
            >
              <Upload className="w-4 h-4" strokeWidth={1.5} />
              Upload call
            </Link>
            <Link
              href="/app/tests"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold hover:opacity-90"
            >
              <FlaskConical className="w-4 h-4" strokeWidth={1.75} />
              Run release tests
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Calls monitored"
          value={isLoading ? '—' : kpis.totalCalls.toLocaleString('en-IN')}
          sublabel="Auto-redacted & scored on 12 checks"
        />
        <KpiCard
          label="Average quality score"
          value={isLoading ? '—' : `${kpis.avgScore} / 100`}
          sublabel={kpis.avgScore >= 80 ? 'Within release target (≥ 80)' : 'Below release target'}
          tone={kpis.avgScore >= 80 ? 'good' : kpis.avgScore >= 60 ? 'review' : 'failing'}
        />
        <KpiCard
          label="Critical failures"
          value={isLoading ? '—' : kpis.criticalCount}
          sublabel="Calls capped at ≤ 40 for booking/safety"
          tone={kpis.criticalCount > 0 ? 'failing' : 'good'}
        />
        <KpiCard
          label="Median p95 latency"
          value={isLoading ? '—' : formatLatency(kpis.medianLatencyMs)}
          sublabel="Target turn response < 2.0 s"
          tone={kpis.medianLatencyMs > 2500 ? 'review' : 'good'}
        />
      </div>

      {/* Trend & Active Incidents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="lg:col-span-2 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="type-h3 text-[var(--ink)]">Quality score trend</h2>
              <p className="type-body-sm text-[var(--ink-2)]">Daily average call score across monitored agents</p>
            </div>
            <Link href="/app/calls" className="type-body-sm font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1">
              All calls <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-[230px] w-full">
            {trend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--line)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: 'var(--ink)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="avgScore"
                    name="Avg Score"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="var(--primary)"
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center type-body-sm text-[var(--ink-2)]">
                {isLoading ? 'Loading trend…' : 'No trend data in this window.'}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="type-h3 text-[var(--ink)]">Active incidents</h2>
            <Link href="/app/incidents" className="type-body-sm font-medium text-[var(--primary)] hover:underline">
              View all
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-16 rounded bg-[var(--surface-2)]" />
              <div className="h-16 rounded bg-[var(--surface-2)]" />
            </div>
          ) : openIncidents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <CheckCircle2 className="w-7 h-7 text-[var(--good)] mb-2" strokeWidth={1.5} />
              <p className="type-body-sm text-[var(--ink-2)]">No active incidents</p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {openIncidents.map((inc: any) => (
                <Link
                  key={inc.id}
                  href={`/app/incidents/${inc.id}`}
                  className="block p-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] hover:border-[var(--primary)] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="type-body-sm font-medium text-[var(--ink)] leading-snug">{inc.title}</span>
                    <StatusPill
                      label={inc.severity}
                      tone={inc.severity === 'critical' ? 'failing' : 'review'}
                    />
                  </div>
                  <div className="text-[11px] text-[var(--ink-2)] flex items-center justify-between">
                    <span className="capitalize">{inc.status}</span>
                    <span className="tabular-nums">{relativeTime(inc.openedAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Needs Attention & Version Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[var(--failing)]" strokeWidth={1.5} />
              <h2 className="type-h3 text-[var(--ink)]">Calls needing attention</h2>
            </div>
            <Link href="/app/review" className="type-body-sm font-medium text-[var(--primary)] hover:underline">
              Review queue
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-12 rounded bg-[var(--surface-2)]" />
              <div className="h-12 rounded bg-[var(--surface-2)]" />
              <div className="h-12 rounded bg-[var(--surface-2)]" />
            </div>
          ) : attention.length === 0 ? (
            <EmptyState
              title="All clear"
              description="No failing or flagged calls waiting in this view."
            />
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {attention.slice(0, 6).map((c: any) => (
                <Link
                  key={c.id}
                  href={`/app/calls/${c.id}`}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--surface-2)] -mx-2 px-2 rounded transition-colors"
                >
                  <div className="min-w-0">
                    <div className="type-body-sm font-medium text-[var(--ink)] truncate">
                      {c.agentName || `Agent #${c.agentId}`} · <span className="tabular-nums text-[var(--ink-2)]">#{c.id}</span>
                    </div>
                    <div className="text-[12px] text-[var(--ink-2)] flex items-center gap-2">
                      <span>{c.intent || 'General enquiry'}</span>
                      <span>·</span>
                      <span className="uppercase">{c.language}</span>
                      <span>·</span>
                      <span className="tabular-nums">{formatTimecode(c.durationMs)}</span>
                    </div>
                  </div>
                  <ScoreBadge score={c.score} band={c.band} size="sm" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="type-h3 text-[var(--ink)]">Agent & version health</h2>
            <Link href="/app/agents" className="type-body-sm font-medium text-[var(--primary)] hover:underline">
              Manage agents
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-10 rounded bg-[var(--surface-2)]" />
              <div className="h-10 rounded bg-[var(--surface-2)]" />
            </div>
          ) : versions.length === 0 ? (
            <EmptyState
              title="No version data yet"
              description="Connect an agent or upload calls to track release health."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left type-body-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] type-label text-[var(--ink-2)]">
                    <th className="py-2 font-medium">Agent</th>
                    <th className="py-2 font-medium">Version</th>
                    <th className="py-2 font-medium text-right">Calls</th>
                    <th className="py-2 font-medium text-right">Avg score</th>
                    <th className="py-2 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {versions.slice(0, 8).map((v: any, idx: number) => {
                    const b = scoreToBand(v.avgScore);
                    return (
                      <tr key={`${v.agentId}-${v.versionLabel}-${idx}`} className="hover:bg-[var(--surface-2)]">
                        <td className="py-2.5 pr-2 font-medium text-[var(--ink)]">
                          <Link href={`/app/agents/${v.agentId}`} className="hover:text-[var(--primary)]">
                            {v.agentName}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-2 font-mono text-[12px] text-[var(--ink-2)]">{v.versionLabel}</td>
                        <td className="py-2.5 pr-2 text-right tabular-nums text-[var(--ink-2)]">{v.callCount}</td>
                        <td className="py-2.5 pr-2 text-right tabular-nums font-medium text-[var(--ink)]">{v.avgScore}</td>
                        <td className="py-2.5 text-right">
                          <StatusPill
                            label={bandLabel(b)}
                            tone={b === 'good' ? 'good' : b === 'needs_review' ? 'review' : 'failing'}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
