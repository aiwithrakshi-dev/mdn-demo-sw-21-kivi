/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, Mail, Phone } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader, EmptyState, StatusPill } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

export default function ClientsPage() {
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => apiFetch<{ clients: any[] }>('/api/v1/clients'),
  });

  const createClient = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/clients', {
        method: 'POST',
        json: { name, contactEmail: email, contactPhone: phone },
      }),
    onSuccess: () => {
      toast.success('Client added');
      setShowNew(false);
      setName('');
      setEmail('');
      setPhone('');
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (e: any) => toast.error(e.message || 'Could not add client'),
  });

  const clients = data?.clients ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Clients"
        description="Agency client accounts, weekly report schedules, and client-viewer audio access controls."
        actions={
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Add client
          </button>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
          <div className="h-40 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-40 rounded-[var(--radius-md)] bg-[var(--surface)]" />
          <div className="h-40 rounded-[var(--radius-md)] bg-[var(--surface)]" />
        </div>
      ) : clients.length === 0 ? (
        <EmptyState title="No clients yet" description="Add a client organization to group their voice agents and reports." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((c: any) => (
            <div
              key={c.id}
              className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[var(--primary)] shrink-0" strokeWidth={1.5} />
                    <h3 className="type-h3 text-[var(--ink)]">{c.name}</h3>
                  </div>
                </div>
                <div className="space-y-1 text-[12px] text-[var(--ink-2)] mt-2">
                  {c.contactEmail && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" /> {c.contactEmail}
                    </div>
                  )}
                  {c.contactPhone && (
                    <div className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3.5 h-3.5" /> {c.contactPhone}
                    </div>
                  )}
                </div>
              </div>
              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between text-[11px]">
                <StatusPill label={c.reportSchedule || 'weekly'} tone="neutral" />
                <StatusPill
                  label={c.allowClientAudio ? 'Client audio: On' : 'Client audio: Off'}
                  tone={c.allowClientAudio ? 'good' : 'neutral'}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 max-w-md w-full">
            <h3 className="type-h3 text-[var(--ink)] mb-4">Add agency client</h3>
            <div className="space-y-3">
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Client name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Nandi Diagnostics (Mysuru)"
                  className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
              </div>
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Contact email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ops@client.demo"
                  className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
              </div>
              <div>
                <label className="block type-label text-[var(--ink-2)] mb-1">Contact phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 90000 04004"
                  className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] type-body-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!name.trim() || createClient.isPending}
                onClick={() => createClient.mutate()}
                className="h-9 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
              >
                {createClient.isPending ? 'Saving…' : 'Create client'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
