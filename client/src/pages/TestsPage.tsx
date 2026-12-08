/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Plus, ShieldCheck, ShieldAlert, CheckCircle2, XCircle, Download } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, StatusPill } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

export default function TestsPage() {
  const qc = useQueryClient();
  const [selectedSuiteId, setSelectedSuiteId] = useState<number | null>(null);
  const [showNewSuite, setShowNewSuite] = useState(false);
  const [suiteName, setSuiteName] = useState('');
  const [suiteDesc, setSuiteDesc] = useState('');
  const [suiteAgentId, setSuiteAgentId] = useState('');

  const { data: suitesData, isLoading } = useQuery({
    queryKey: ['test-suites'],
    queryFn: () => apiFetch<{ suites: any[] }>('/api/v1/test-suites'),
  });

  const { data: agentsData } = useQuery({
    queryKey: ['agents-tests'],
    queryFn: () => apiFetch<{ agents: any[] }>('/api/v1/agents'),
  });

  const suites = suitesData?.suites ?? [];
  const activeSuiteId = selectedSuiteId ?? suites[0]?.id ?? null;

  const { data: detailData } = useQuery({
    queryKey: ['test-suite-detail', activeSuiteId],
    queryFn: () => apiFetch<any>(`/api/v1/test-suites/${activeSuiteId}`),
    enabled: Boolean(activeSuiteId),
  });

  const createSuite = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/test-suites', {
        method: 'POST',
        json: {
          agentId: Number(suiteAgentId || agentsData?.agents?.[0]?.id),
          name: suiteName,
          description: suiteDesc,
        },
      }),
    onSuccess: (res: any) => {
      toast.success('Test suite created');
      setShowNewSuite(false);
      setSuiteName('');
      setSuiteDesc('');
      if (res?.suite?.id) setSelectedSuiteId(res.suite.id);
      qc.invalidateQueries({ queryKey: ['test-suites'] });
    },
    onError: (e: any) => toast.error(e.message || 'Could not create suite'),
  });

  const runSuite = useMutation({
    mutationFn: (suiteId: number) =>
      apiFetch<any>(`/api/v1/test-suites/${suiteId}/runs`, {
        method: 'POST',
        json: { mode: 'simulated_platform' },
      }),
    onSuccess: (res: any) => {
      const verdict = res?.run?.releaseVerdict === 'ready' ? 'Ready to release' : 'Release blocked';
      toast.success(`Test run completed — ${verdict}`);
      qc.invalidateQueries({ queryKey: ['test-suite-detail', activeSuiteId] });
      qc.invalidateQueries({ queryKey: ['test-suites'] });
    },
    onError: (e: any) => toast.error(e.message || 'Test run failed'),
  });

  const activeSuite = detailData?.suite;
  const scenarios = detailData?.scenarios ?? [];
  const runs = detailData?.runs ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Release Tests"
        description="Run simulated caller scenarios against any agent version before shipping to production."
        actions={
          <button
            type="button"
            onClick={() => setShowNewSuite(true)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold hover:opacity-90"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            New test suite
          </button>
        }
      />

      {isLoading ? (
        <div className="h-64 rounded-[var(--radius-md)] bg-[var(--surface)] animate-pulse" />
      ) : suites.length === 0 ? (
        <EmptyState
          title="No test suites yet"
          description="Create a regression test suite to verify booking rules, prices, and escalations before releasing."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Suites sidebar */}
          <div className="lg:col-span-4 space-y-2.5">
            {suites.map((s: any) => {
              const selected = s.id === activeSuiteId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSuiteId(s.id)}
                  className={`w-full text-left p-4 rounded-[var(--radius-md)] border transition-colors ${
                    selected
                      ? 'bg-[var(--surface)] border-[var(--primary)]'
                      : 'bg-[var(--surface)] border-[var(--line)] hover:border-[var(--primary)]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="type-body-sm font-semibold text-[var(--ink)]">{s.name}</span>
                    {s.lastVerdict && (
                      <StatusPill
                        label={s.lastVerdict === 'ready' ? 'Ready' : 'Blocked'}
                        tone={s.lastVerdict === 'ready' ? 'good' : 'failing'}
                      />
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--ink-2)] line-clamp-2">{s.description}</p>
                  <div className="mt-2 text-[11px] text-[var(--ink-2)] tabular-nums">
                    {s.scenarioCount ?? 0} scenarios · {s.runCount ?? 0} runs
                  </div>
                </button>
              );
            })}
          </div>

          {/* Suite Detail */}
          <div className="lg:col-span-8 space-y-5">
            {activeSuite && (
              <>
                <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                    <div>
                      <h2 className="type-h2 text-[var(--ink)]">{activeSuite.name}</h2>
                      <p className="type-body-sm text-[var(--ink-2)] mt-1">{activeSuite.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/v1/test-suites/${activeSuite.id}/guided-pack`}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm hover:border-[var(--primary)]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Guided pack
                      </a>
                      <button
                        type="button"
                        disabled={runSuite.isPending}
                        onClick={() => runSuite.mutate(activeSuite.id)}
                        className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold hover:opacity-90 disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {runSuite.isPending ? 'Running…' : 'Run suite'}
                      </button>
                    </div>
                  </div>

                  {/* Recent Runs */}
                  <h3 className="type-label text-[var(--ink-2)] mb-2">Release gate runs</h3>
                  <div className="space-y-2 mb-5">
                    {runs.map((r: any) => {
                      const ready = r.releaseVerdict === 'ready';
                      const sum = r.summaryJson ?? {};
                      return (
                        <div
                          key={r.id}
                          className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5">
                            {ready ? (
                              <ShieldCheck className="w-4 h-4 text-[var(--good)]" strokeWidth={1.75} />
                            ) : (
                              <ShieldAlert className="w-4 h-4 text-[var(--failing)]" strokeWidth={1.75} />
                            )}
                            <div>
                              <div className="type-body-sm font-medium text-[var(--ink)]">
                                Run <span className="tabular-nums">#{r.id}</span> ·{' '}
                                <span className="font-mono">{r.versionLabel || `v${r.versionId}`}</span>
                              </div>
                              <div className="text-[11px] text-[var(--ink-2)] tabular-nums">
                                {sum.passed ?? 0}/{sum.total ?? scenarios.length} passed · Avg score {sum.avgScore ?? '—'}
                              </div>
                            </div>
                          </div>
                          <StatusPill
                            label={ready ? 'Ready to release' : 'Release blocked'}
                            tone={ready ? 'good' : 'failing'}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Scenarios */}
                  <h3 className="type-label text-[var(--ink-2)] mb-2">Scenarios ({scenarios.length})</h3>
                  <div className="divide-y divide-[var(--line)] border border-[var(--line)] rounded-[var(--radius-sm)]">
                    {scenarios.map((sc: any) => (
                      <div key={sc.id} className="p-3 flex items-start justify-between gap-3 bg-[var(--paper)]">
                        <div>
                          <div className="type-body-sm font-medium text-[var(--ink)] flex items-center gap-2">
                            <span>{sc.title}</span>
                            {sc.critical && <StatusPill label="Critical" tone="failing" />}
                          </div>
                          <p className="text-[12px] text-[var(--ink-2)] mt-0.5">{sc.goal}</p>
                        </div>
                        <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink-2)] shrink-0">
                          {sc.personaJson?.language || 'en'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* New Suite Modal */}
      {showNewSuite && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 max-w-md w-full">
            <h3 className="type-h3 text-[var(--ink)] mb-4">Create test suite</h3>
            <div className="space-y-3">
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Agent</label>
                <select
                  value={suiteAgentId}
                  onChange={(e) => setSuiteAgentId(e.target.value)}
                  className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                >
                  {(agentsData?.agents ?? []).map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Suite name</label>
                <input
                  type="text"
                  value={suiteName}
                  onChange={(e) => setSuiteName(e.target.value)}
                  placeholder="e.g. Clinic Booking Regression Gate"
                  className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
              </div>
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Description</label>
                <textarea
                  value={suiteDesc}
                  onChange={(e) => setSuiteDesc(e.target.value)}
                  rows={3}
                  className="p-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowNewSuite(false)}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] type-body-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createSuite.isPending || !suiteName.trim()}
                onClick={() => createSuite.mutate()}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
              >
                {createSuite.isPending ? 'Creating…' : 'Create suite'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
