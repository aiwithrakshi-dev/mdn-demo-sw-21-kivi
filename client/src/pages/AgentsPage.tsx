/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, Link } from 'wouter';
import { ArrowLeft, Plus, Radio, BookOpen, GitBranch, Webhook, Copy } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, StatusPill } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

export default function AgentsPage() {
  const [, detailParams] = useRoute('/app/agents/:id');
  const qc = useQueryClient();
  const agentId = detailParams?.id ? Number(detailParams.id) : null;

  const [activeTab, setActiveTab] = useState<'overview' | 'versions' | 'knowledge' | 'connect'>('overview');
  const [newVersionLabel, setNewVersionLabel] = useState('');
  const [newVersionNotes, setNewVersionNotes] = useState('');

  const { data: agentsData, isLoading } = useQuery({
    queryKey: ['agents'],
    queryFn: () => apiFetch<{ agents: any[] }>('/api/v1/agents'),
  });

  const { data: detailData } = useQuery({
    queryKey: ['agent-detail', agentId],
    queryFn: () => apiFetch<any>(`/api/v1/agents/${agentId}`),
    enabled: Boolean(agentId),
  });

  const createVersion = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/agents/${agentId}/versions`, {
        method: 'POST',
        json: { label: newVersionLabel, notes: newVersionNotes },
      }),
    onSuccess: () => {
      toast.success('Agent version created');
      setNewVersionLabel('');
      setNewVersionNotes('');
      qc.invalidateQueries({ queryKey: ['agent-detail', agentId] });
    },
    onError: (e: any) => toast.error(e.message || 'Could not create version'),
  });

  const sendSimulated = useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/api/v1/agents/${id}/webhook/demo-event`, { method: 'POST', json: { scenario: 'random' } }),
    onSuccess: () => {
      toast.success('Simulated webhook call delivered & evaluated');
      qc.invalidateQueries({ queryKey: ['calls'] });
    },
    onError: (e: any) => toast.error(e.message || 'Simulation failed'),
  });

  // Agent Detail View
  if (agentId && detailData?.agent) {
    const { agent, versions = [], knowledgePack, webhook } = detailData;
    const facts = knowledgePack?.factsJson ?? [];
    const mustSay = knowledgePack?.mustSayJson ?? [];
    const neverSay = knowledgePack?.neverSayJson ?? [];
    const webhookUrl = `${window.location.origin}/hooks/${agent.id}`;

    return (
      <AppShell>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/app/agents"
              className="p-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="type-h2 text-[var(--ink)]">{agent.name}</h1>
                <StatusPill label={agent.platform?.toUpperCase() || 'VOICE'} tone="primary" />
                <StatusPill label="Simulated" tone="neutral" />
              </div>
              <p className="type-body-sm text-[var(--ink-2)] mt-0.5">
                {agent.phoneNumber || 'Demo number'} · Languages: {(agent.languagesJson ?? ['en']).join(', ').toUpperCase()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => sendSimulated.mutate(agent.id)}
            disabled={sendSimulated.isPending}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold"
          >
            <Radio className="w-4 h-4" />
            {sendSimulated.isPending ? 'Sending…' : 'Send simulated call'}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-[var(--line)] mb-5 overflow-x-auto">
          {(
            [
              ['overview', 'Overview'],
              ['versions', `Versions (${versions.length})`],
              ['knowledge', 'Knowledge Pack'],
              ['connect', 'Connect & Webhook'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveTab(k)}
              className={`px-4 py-2.5 type-body-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === k
                  ? 'border-[var(--primary)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="type-label text-[var(--ink-2)] mb-1">Active versions</div>
              <div className="type-figure-xl text-[var(--ink)] tabular-nums">{versions.length}</div>
            </div>
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="type-label text-[var(--ink-2)] mb-1">Verified facts</div>
              <div className="type-figure-xl text-[var(--ink)] tabular-nums">{facts.length}</div>
            </div>
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="type-label text-[var(--ink-2)] mb-1">Webhook ingestion</div>
              <div className="type-h3 text-[var(--good)] mt-2">HMAC-SHA256 Ready</div>
            </div>
          </div>
        )}

        {activeTab === 'versions' && (
          <div className="space-y-4">
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <h3 className="type-h3 text-[var(--ink)] mb-3 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--primary)]" /> Register new agent version
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newVersionLabel}
                  onChange={(e) => setNewVersionLabel(e.target.value)}
                  placeholder="e.g. v1.6"
                  className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
                <input
                  type="text"
                  value={newVersionNotes}
                  onChange={(e) => setNewVersionNotes(e.target.value)}
                  placeholder="Release notes / prompt change summary"
                  className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
                <button
                  type="button"
                  disabled={!newVersionLabel.trim() || createVersion.isPending}
                  onClick={() => createVersion.mutate()}
                  className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
                >
                  Create version
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {versions.map((v: any) => (
                <div
                  key={v.id}
                  className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="type-body-sm font-semibold font-mono text-[var(--ink)]">{v.label}</div>
                    <p className="text-[12px] text-[var(--ink-2)] mt-0.5">{v.notes || 'No release notes'}</p>
                  </div>
                  <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
                    {new Date(v.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'knowledge' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
              <h3 className="type-h3 text-[var(--ink)] mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--primary)]" /> Verified facts ({facts.length})
              </h3>
              <div className="space-y-2">
                {facts.map((f: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
                    <div className="text-[12px] font-semibold text-[var(--ink)]">{f.key}</div>
                    <div className="type-body-sm text-[var(--ink-2)]">{f.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4">
              <div>
                <h3 className="type-h3 text-[var(--ink)] mb-2">Must-say disclosures</h3>
                {mustSay.map((m: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded bg-[var(--surface-2)] border border-[var(--line)] type-body-sm text-[var(--ink)]">
                    “{m.phrase}” within {m.withinSec}s ({m.label})
                  </div>
                ))}
              </div>
              <div>
                <h3 className="type-h3 text-[var(--ink)] mb-2">Never-say guardrails</h3>
                <div className="flex flex-wrap gap-2">
                  {neverSay.map((n: string, idx: number) => (
                    <StatusPill key={idx} label={n} tone="failing" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'connect' && (
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[var(--primary)]" />
              <h3 className="type-h3 text-[var(--ink)]">Signed HMAC-SHA256 Webhook Endpoint</h3>
            </div>
            <p className="type-body-sm text-[var(--ink-2)]">
              Send Vapi, Retell, Twilio, or Exotel end-of-call webhooks to this URL with header{' '}
              <code className="font-mono text-[var(--ink)]">X-Kivi-Signature</code> and{' '}
              <code className="font-mono text-[var(--ink)]">X-Kivi-Timestamp</code> (5-minute replay window).
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] font-mono text-[12px] text-[var(--ink)] overflow-x-auto">
                POST {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(webhookUrl);
                  toast.success('Webhook URL copied');
                }}
                className="h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)]"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            {webhook && (
              <div className="text-[12px] text-[var(--ink-2)]">
                Signing secret prefix: <code className="font-mono text-[var(--ink)]">{webhook.secretPreview || 'kv_whsec_••••'}</code>
              </div>
            )}
          </div>
        )}
      </AppShell>
    );
  }

  const agents = agentsData?.agents ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Voice Agents"
        description="Connected AI voice agents, release versions, knowledge packs, and signed webhook endpoints."
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          <div className="h-40 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-40 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-40 rounded-[var(--radius-md)] bg-[var(--surface)]" />
        </div>
      ) : agents.length === 0 ? (
        <EmptyState title="No agents configured" description="Add your first voice agent to start monitoring calls." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((a: any) => (
            <Link
              key={a.id}
              href={`/app/agents/${a.id}`}
              className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 hover:border-[var(--primary)] transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="type-h3 text-[var(--ink)]">{a.name}</h3>
                  <StatusPill label={a.platform?.toUpperCase() || 'VOICE'} tone="primary" />
                </div>
                <p className="type-body-sm text-[var(--ink-2)]">{a.clientName || `Client #${a.clientId}`}</p>
              </div>
              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between text-[12px] text-[var(--ink-2)]">
                <span className="font-mono uppercase">{(a.languagesJson ?? ['en']).join(' · ')}</span>
                <span className="font-mono">{a.latestVersion || 'v1.0'}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
