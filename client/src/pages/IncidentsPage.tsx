/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, Link } from 'wouter';
import { ArrowLeft, Bell, Plus, MessageSquare } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, StatusPill } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

export default function IncidentsPage() {
  const [, detailParams] = useRoute('/app/incidents/:id');
  const qc = useQueryClient();
  const [tab, setTab] = useState<'incidents' | 'rules'>('incidents');
  const [noteText, setNoteText] = useState('');

  const incidentId = detailParams?.id ? Number(detailParams.id) : null;

  const { data: incData, isLoading } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => apiFetch<{ incidents: any[] }>('/api/v1/incidents'),
  });

  const { data: rulesData } = useQuery({
    queryKey: ['alert-rules'],
    queryFn: () => apiFetch<{ rules: any[] }>('/api/v1/alert-rules'),
  });

  const { data: detailData } = useQuery({
    queryKey: ['incident-detail', incidentId],
    queryFn: () => apiFetch<any>(`/api/v1/incidents/${incidentId}`),
    enabled: Boolean(incidentId),
  });

  const updateIncident = useMutation({
    mutationFn: ({ id, status, note }: { id: number; status?: string; note?: string }) =>
      apiFetch(`/api/v1/incidents/${id}`, { method: 'PATCH', json: { status, note } }),
    onSuccess: () => {
      toast.success('Incident updated');
      setNoteText('');
      qc.invalidateQueries({ queryKey: ['incidents'] });
      if (incidentId) qc.invalidateQueries({ queryKey: ['incident-detail', incidentId] });
    },
    onError: (e: any) => toast.error(e.message || 'Update failed'),
  });

  const toggleRule = useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) =>
      apiFetch(`/api/v1/alert-rules/${id}`, { method: 'PATCH', json: { enabled } }),
    onSuccess: () => {
      toast.success('Alert rule updated');
      qc.invalidateQueries({ queryKey: ['alert-rules'] });
    },
  });

  // Incident Detail View
  if (incidentId && detailData?.incident) {
    const inc = detailData.incident;
    const notes = inc.notesJson ?? [];
    return (
      <AppShell>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/app/incidents"
              className="p-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="type-h2 text-[var(--ink)]">{inc.title}</h1>
                <StatusPill label={inc.severity} tone={inc.severity === 'critical' ? 'failing' : 'review'} />
                <StatusPill
                  label={inc.status}
                  tone={inc.status === 'resolved' ? 'good' : inc.status === 'investigating' ? 'review' : 'failing'}
                />
              </div>
              <p className="type-body-sm text-[var(--ink-2)] mt-0.5">
                Incident #{inc.id} · Opened {new Date(inc.openedAt).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {inc.status !== 'investigating' && inc.status !== 'resolved' && (
              <button
                type="button"
                onClick={() => updateIncident.mutate({ id: inc.id, status: 'investigating' })}
                className="h-9 px-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] type-body-sm font-medium"
              >
                Mark investigating
              </button>
            )}
            {inc.status !== 'resolved' && (
              <button
                type="button"
                onClick={() => updateIncident.mutate({ id: inc.id, status: 'resolved' })}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--good)] text-white type-body-sm font-semibold"
              >
                Resolve incident
              </button>
            )}
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5">
          <h2 className="type-h3 text-[var(--ink)] mb-4 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[var(--primary)]" /> Investigation timeline
          </h2>
          <div className="space-y-3 mb-5">
            {notes.length === 0 ? (
              <p className="type-body-sm text-[var(--ink-2)]">No notes logged yet.</p>
            ) : (
              notes.map((n: any) => (
                <div key={n.id} className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
                  <div className="flex items-center justify-between text-[12px] text-[var(--ink-2)] mb-1">
                    <strong className="text-[var(--ink)]">{n.authorName || 'Team member'}</strong>
                    <span className="tabular-nums">{new Date(n.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="type-body-sm text-[var(--ink)]">{n.text}</p>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add an investigation note or fix summary…"
              className="flex-1 h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
            />
            <button
              type="button"
              disabled={!noteText.trim() || updateIncident.isPending}
              onClick={() => updateIncident.mutate({ id: inc.id, note: noteText })}
              className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
            >
              Post note
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  const incidents = incData?.incidents ?? [];
  const rules = rulesData?.rules ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Incidents & Alerts"
        description="Automated threshold rules and active production reliability incidents across all clients."
        pulseVariant={incidents.some((i: any) => i.status === 'open') ? 'alert' : 'calm'}
        actions={
          <div className="inline-flex rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-1">
            <button
              type="button"
              onClick={() => setTab('incidents')}
              className={`px-3 py-1.5 rounded-[var(--radius-sm)] type-body-sm font-medium ${
                tab === 'incidents' ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--ink-2)]'
              }`}
            >
              Incidents ({incidents.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('rules')}
              className={`px-3 py-1.5 rounded-[var(--radius-sm)] type-body-sm font-medium ${
                tab === 'rules' ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--ink-2)]'
              }`}
            >
              Alert rules ({rules.length})
            </button>
          </div>
        }
      />

      {tab === 'incidents' ? (
        isLoading ? (
          <div className="h-48 rounded-[var(--radius-md)] bg-[var(--surface)] animate-pulse" />
        ) : incidents.length === 0 ? (
          <EmptyState title="No incidents" description="All agents are operating within configured alert thresholds." />
        ) : (
          <div className="space-y-3">
            {incidents.map((inc: any) => (
              <Link
                key={inc.id}
                href={`/app/incidents/${inc.id}`}
                className="block rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 hover:border-[var(--primary)] transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <h3 className="type-h3 text-[var(--ink)]">{inc.title}</h3>
                  <div className="flex items-center gap-2">
                    <StatusPill label={inc.severity} tone={inc.severity === 'critical' ? 'failing' : 'review'} />
                    <StatusPill
                      label={inc.status}
                      tone={inc.status === 'resolved' ? 'good' : inc.status === 'investigating' ? 'review' : 'failing'}
                    />
                  </div>
                </div>
                <div className="type-body-sm text-[var(--ink-2)] flex flex-wrap items-center gap-2">
                  <span>Incident #{inc.id}</span>
                  <span>·</span>
                  <span>Opened {new Date(inc.openedAt).toLocaleDateString()}</span>
                  <span>·</span>
                  <span>{(inc.notesJson ?? []).length} timeline notes</span>
                </div>
              </Link>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {rules.map((r: any) => (
            <div
              key={r.id}
              className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="type-body-sm font-semibold text-[var(--ink)] flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[var(--primary)]" strokeWidth={1.5} />
                  {r.name}
                </div>
                <div className="text-[12px] text-[var(--ink-2)] mt-1 tabular-nums">
                  Metric: <span className="font-mono">{r.metric}</span> · Threshold:{' '}
                  <span className="font-mono">{r.threshold}</span> · Window: {r.windowMinutes} min
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleRule.mutate({ id: r.id, enabled: !r.enabled })}
                className={`h-8 px-3 rounded-[var(--radius-sm)] type-body-sm font-medium border ${
                  r.enabled
                    ? 'bg-[var(--good)]/15 border-[var(--good)]/40 text-[var(--good)]'
                    : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink-2)]'
                }`}
              >
                {r.enabled ? 'Enabled' : 'Paused'}
              </button>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
