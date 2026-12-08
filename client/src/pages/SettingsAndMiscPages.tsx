/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  RefreshCw,
  MessageCircle,
  ExternalLink,
  CheckCircle2,
  Server,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useKiviAuth } from '../contexts/AuthContext';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, StatusPill, ScoreBadge, KpiCard } from '../components/kivi/CoreWidgets';
import { DrawPulse } from '../motion/primitives';
import { EVALUATOR_LIBRARY } from '../../../shared/domain';
import { APP_NAME, CREDIT } from '../../../shared/credits';
import { toast } from 'sonner';

export function ActivityPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['activity'],
    queryFn: () => apiFetch<{ audit: any[]; jobs: any[]; outbox: any[] }>('/api/v1/activity'),
  });

  return (
    <AppShell>
      <PageHeader
        title="Activity & Audit Log"
        description="Immutable audit trail of audio access, overrides, deletions, background jobs, and alert notifications."
      />
      {isLoading ? (
        <div className="h-48 rounded-[var(--radius-md)] bg-[var(--surface)] animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
            <h2 className="type-h3 text-[var(--ink)] mb-3">Audit log</h2>
            <div className="divide-y divide-[var(--line)]">
              {(data?.audit ?? []).map((a: any) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3 type-body-sm">
                  <div>
                    <span className="font-mono text-[12px] text-[var(--primary)]">{a.action}</span>
                    <span className="text-[var(--ink-2)] ml-2">
                      {a.entityType} #{a.entityId}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <h2 className="type-h3 text-[var(--ink)] mb-3">Background jobs</h2>
              <div className="space-y-2.5">
                {(data?.jobs ?? []).map((j: any) => (
                  <div key={j.id} className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[12px] text-[var(--ink)]">{j.kind}</span>
                      <StatusPill label={j.status} tone={j.status === 'done' ? 'good' : 'review'} />
                    </div>
                    <p className="text-[12px] text-[var(--ink-2)] mt-1">{j.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <h2 className="type-h3 text-[var(--ink)] mb-3">Email outbox (simulated)</h2>
              <div className="space-y-2.5">
                {(data?.outbox ?? []).map((o: any) => (
                  <div key={o.id} className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
                    <div className="text-[12px] font-medium text-[var(--ink)]">{o.subject}</div>
                    <div className="text-[11px] text-[var(--ink-2)] mt-0.5">To: {o.toEmail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export function SettingsPage() {
  const qc = useQueryClient();
  const { user, theme, toggleTheme } = useKiviAuth();
  const [retentionDays, setRetentionDays] = useState(30);

  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<any>('/api/v1/settings'),
  });

  const saveSettings = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/settings/org', {
        method: 'PATCH',
        json: { retentionJson: { audioDays: retentionDays, transcriptDays: 90 } },
      }),
    onSuccess: () => {
      toast.success('Workspace privacy & retention settings saved');
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (e: any) => toast.error(e.message || 'Save failed'),
  });

  const resetDemo = useMutation({
    mutationFn: () => apiFetch('/api/v1/settings/reset-demo', { method: 'POST', json: {} }),
    onSuccess: () => {
      toast.success('Demo workspace reset cleanly');
      qc.invalidateQueries();
    },
    onError: (e: any) => toast.error(e.message || 'Reset failed'),
  });

  const org = data?.organization;
  const integrations = data?.integrations ?? [];
  const members = data?.members ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Settings"
        description="Privacy, audio retention, PII redaction, simulated voice adapters, team roles, and usage."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Privacy & Retention */}
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-h3 text-[var(--ink)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--good)]" /> Privacy & Retention
            </h2>
            <StatusPill label="Demo plan, no billing" tone="neutral" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
              <div className="type-label text-[var(--ink-2)]">Workspace</div>
              <div className="type-body-sm font-semibold text-[var(--ink)] mt-1">{org?.name || user?.orgName}</div>
            </div>
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
              <div className="type-label text-[var(--ink-2)]">Monitored minutes</div>
              <div className="type-body-sm font-semibold text-[var(--ink)] tabular-nums mt-1">
                {Number(org?.minutesUsed ?? 412.6).toFixed(1)} min
              </div>
            </div>
          </div>

          <div>
            <label className="block type-label text-[var(--ink-2)] mb-1">Audio retention window (days)</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={7}
                max={365}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="h-10 px-3 w-32 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] tabular-nums"
              />
              <button
                type="button"
                onClick={() => saveSettings.mutate()}
                disabled={saveSettings.isPending}
                className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold"
              >
                Save policy
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between">
            <div>
              <div className="type-body-sm font-medium text-[var(--ink)]">Appearance</div>
              <div className="text-[12px] text-[var(--ink-2)]">Current theme: {theme}</div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] type-body-sm font-medium"
            >
              Switch to {theme === 'dark' ? 'light' : 'dark'} mode
            </button>
          </div>
        </div>

        {/* Connected Platforms */}
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-3">
          <h2 className="type-h3 text-[var(--ink)]">Voice platform adapters</h2>
          <p className="type-body-sm text-[var(--ink-2)]">
            Zero external API keys required. All adapters operate locally with full HMAC webhook verification.
          </p>
          <div className="space-y-2">
            {integrations.map((i: any) => (
              <div
                key={i.id}
                className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-between"
              >
                <div className="type-body-sm font-medium text-[var(--ink)] capitalize">{i.kind}</div>
                <div className="flex items-center gap-2">
                  {i.simulated && <StatusPill label="Simulated" tone="neutral" />}
                  <StatusPill label={i.status} tone="good" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Team Members */}
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <h2 className="type-h3 text-[var(--ink)] mb-3">Team & Roles ({members.length})</h2>
          <div className="divide-y divide-[var(--line)]">
            {members.map((m: any) => (
              <div key={m.userId} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="type-body-sm font-medium text-[var(--ink)]">{m.name}</div>
                  <div className="text-[12px] text-[var(--ink-2)]">{m.email}</div>
                </div>
                <StatusPill label={m.role} tone="primary" />
              </div>
            ))}
          </div>
        </div>

        {/* Demo Reset */}
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between">
          <div>
            <h2 className="type-h3 text-[var(--ink)] mb-1">Demo environment</h2>
            <p className="type-body-sm text-[var(--ink-2)]">
              Restore the VoiceWorks Studio demo workspace (600 calls, 6 agents, 8 clusters, 3 test suites, 4 incidents) to its initial state.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              disabled={resetDemo.isPending}
              onClick={() => resetDemo.mutate()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)]"
            >
              <RefreshCw className="w-4 h-4" />
              {resetDemo.isPending ? 'Resetting…' : 'Reset demo data'}
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export function DesignSystemPage() {
  const swatches = [
    { name: 'Paper', varName: '--paper' },
    { name: 'Surface', varName: '--surface' },
    { name: 'Surface 2', varName: '--surface-2' },
    { name: 'Ink', varName: '--ink' },
    { name: 'Ink 2', varName: '--ink-2' },
    { name: 'Primary', varName: '--primary' },
    { name: 'Good', varName: '--good' },
    { name: 'Review', varName: '--review' },
    { name: 'Failing', varName: '--failing' },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Design System"
        description="Quiet control room — flat surfaces, hairline borders, crisp tabular numerals, and the Pulse motif."
      />
      <div className="space-y-6">
        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <h2 className="type-h3 text-[var(--ink)] mb-4">Color tokens</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {swatches.map((s) => (
              <div key={s.name} className="p-3 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--paper)]">
                <div
                  className="h-10 rounded-[var(--radius-sm)] border border-[var(--line)] mb-2"
                  style={{ background: `var(${s.varName})` }}
                />
                <div className="type-body-sm font-medium text-[var(--ink)]">{s.name}</div>
                <div className="text-[11px] font-mono text-[var(--ink-2)]">{s.varName}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <h2 className="type-h3 text-[var(--ink)] mb-4">Pulse motif & Score badges</h2>
          <div className="flex flex-wrap items-center gap-6">
            <DrawPulse variant="calm" className="w-28 h-6" />
            <DrawPulse variant="active" className="w-28 h-6" />
            <DrawPulse variant="alert" className="w-28 h-6" />
            <ScoreBadge score={94} />
            <ScoreBadge score={72} />
            <ScoreBadge score={38} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export function AboutPage() {
  return (
    <AppShell>
      <PageHeader
        title={`About ${APP_NAME}`}
        description="Voice AI quality assurance and monitoring platform for English, Kannada, and Hindi phone agents."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="lg:col-span-2 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-3">
          <h2 className="type-h2 text-[var(--ink)]">Built for voice teams that ship daily</h2>
          <p className="type-body-sm text-[var(--ink-2)] leading-relaxed">
            {APP_NAME} (ಕಿವಿ — meaning “ear” in Kannada) monitors every production call, redacts personal data automatically before storage, evaluates conversations against 12 deterministic and rubric checks, groups version regressions, and gates new releases with simulated callers.
          </p>
          <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center gap-4">
            <a
              href={CREDIT.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 type-body-sm font-medium text-[var(--primary)] hover:underline"
            >
              {CREDIT.line} <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={CREDIT.contact.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm hover:border-[var(--primary)]"
            >
              <MessageCircle className="w-4 h-4 text-[var(--good)]" />
              {CREDIT.contact.label}: {CREDIT.contact.whatsapp}
            </a>
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-2">
          <h3 className="type-h3 text-[var(--ink)]">Platform specs</h3>
          <div className="type-body-sm text-[var(--ink-2)]">Languages: English, Kannada, Hindi</div>
          <div className="type-body-sm text-[var(--ink-2)]">Evaluators: 12 built-in checks</div>
          <div className="type-body-sm text-[var(--ink-2)]">Critical cap: Score capped at 40</div>
          <div className="type-body-sm text-[var(--ink-2)]">Plan: Demo plan, no billing</div>
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6">
        <h2 className="type-h3 text-[var(--ink)] mb-4">Evaluator library (12 checks)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {EVALUATOR_LIBRARY.map((ev) => (
            <div key={ev.key} className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="type-body-sm font-semibold text-[var(--ink)]">{ev.name}</span>
                <StatusPill
                  label={`${ev.severity} · w${ev.weight}`}
                  tone={ev.severity === 'critical' ? 'failing' : ev.severity === 'major' ? 'review' : 'neutral'}
                />
              </div>
              <p className="text-[12px] text-[var(--ink-2)]">{ev.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function AdminPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<any>('/api/v1/admin/overview'),
  });

  return (
    <AppShell>
      <PageHeader
        title="Platform Admin Console"
        description="Cross-organization health, background worker runs, and platform diagnostics."
      />
      {isLoading ? (
        <div className="h-48 rounded-[var(--radius-md)] bg-[var(--surface)] animate-pulse" />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard label="Organizations" value={data?.counts?.orgs ?? 1} />
            <KpiCard label="Total users" value={data?.counts?.users ?? 6} />
            <KpiCard label="Monitored calls" value={data?.counts?.calls ?? 600} tone="primary" />
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
            <h2 className="type-h3 text-[var(--ink)] mb-3 flex items-center gap-2">
              <Server className="w-4 h-4 text-[var(--primary)]" /> Organizations
            </h2>
            <div className="divide-y divide-[var(--line)]">
              {(data?.organizations ?? []).map((o: any) => (
                <div key={o.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="type-body-sm font-semibold text-[var(--ink)]">{o.name}</div>
                    <div className="text-[12px] text-[var(--ink-2)]">
                      Kind: {o.kind} · Minutes: {Number(o.minutesUsed ?? 0).toFixed(1)}
                    </div>
                  </div>
                  <StatusPill label={o.isDemo ? 'Demo org' : 'Active'} tone="good" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
            <h2 className="type-h3 text-[var(--ink)] mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--good)]" /> Recent worker runs
            </h2>
            <div className="divide-y divide-[var(--line)]">
              {(data?.jobRuns ?? []).map((j: any) => (
                <div key={j.id} className="py-2.5 flex items-center justify-between gap-3 type-body-sm">
                  <div>
                    <span className="font-mono text-[12px] text-[var(--ink)]">{j.kind}</span>
                    <span className="text-[var(--ink-2)] ml-2">{j.summary}</span>
                  </div>
                  <StatusPill label={j.status} tone="good" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
