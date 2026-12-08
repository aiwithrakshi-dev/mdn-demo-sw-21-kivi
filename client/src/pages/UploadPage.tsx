/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Upload, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/kivi/AppShell';
import { PageHeader } from '../components/kivi/CoreWidgets';
import { toast } from 'sonner';

const SAMPLE_TRANSCRIPT = `Agent: Thank you for calling Smile Point Dental. This call may be recorded for quality. How can I help?
Caller: Hi, I would like to book a dental scaling appointment for this Sunday at 11 AM.
Agent: Sure, I have confirmed your dental scaling slot for Sunday at 11:00 AM. The fee is ₹800.
Caller: Great, my phone number is +91 98450 12345. Thank you!`;

export default function UploadPage() {
  const [, navigate] = useLocation();
  const [agentId, setAgentId] = useState('');
  const [language, setLanguage] = useState<'en' | 'kn' | 'hi'>('en');
  const [intent, setIntent] = useState('Appointment booking');
  const [transcriptText, setTranscriptText] = useState(SAMPLE_TRANSCRIPT);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(true);

  const { data: agentsData } = useQuery({
    queryKey: ['agents-upload'],
    queryFn: () => apiFetch<{ agents: any[] }>('/api/v1/agents'),
  });

  const agents = agentsData?.agents ?? [];

  const uploadCall = useMutation({
    mutationFn: async () => {
      const targetAgent = agentId || String(agents[0]?.id || '');
      if (!targetAgent) throw new Error('Select an agent first');
      const form = new FormData();
      form.append('agentId', targetAgent);
      form.append('language', language);
      form.append('intent', intent);
      form.append('consent', String(consent));
      form.append('transcriptText', transcriptText);
      if (audioFile) form.append('file', audioFile);

      return apiFetch<any>('/api/v1/uploads', {
        method: 'POST',
        body: form,
      });
    },
    onSuccess: (res: any) => {
      toast.success(`Call uploaded, redacted, and scored (${res.call?.score ?? 'done'}/100)`);
      if (res.call?.id) navigate(`/app/calls/${res.call.id}`);
      else navigate('/app/calls');
    },
    onError: (e: any) => toast.error(e.message || 'Upload failed'),
  });

  return (
    <AppShell>
      <PageHeader
        title="Upload Call"
        description="Upload a WAV/MP3 recording or paste a transcript for immediate PII redaction and 12-evaluator scoring."
      />

      <div className="max-w-3xl rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block type-label text-[var(--ink-2)] mb-1">Voice agent</label>
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
            >
              {agents.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block type-label text-[var(--ink-2)] mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as any)}
              className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
            >
              <option value="en">English (EN)</option>
              <option value="kn">Kannada (KN)</option>
              <option value="hi">Hindi (HI)</option>
            </select>
          </div>
          <div>
            <label className="block type-label text-[var(--ink-2)] mb-1">Call intent</label>
            <input
              type="text"
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              className="h-10 px-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
            />
          </div>
        </div>

        <div>
          <label className="block type-label text-[var(--ink-2)] mb-1">Audio file (optional WAV / MP3)</label>
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
            className="block w-full text-[13px] text-[var(--ink-2)] file:mr-3 file:py-2 file:px-3 file:rounded-[var(--radius-sm)] file:border file:border-[var(--line)] file:bg-[var(--surface-2)] file:text-[var(--ink)]"
          />
          <p className="text-[11px] text-[var(--ink-2)] mt-1">
            If omitted, Kivi synthesizes a synced playback waveform from the transcript turns.
          </p>
        </div>

        <div>
          <label className="block type-label text-[var(--ink-2)] mb-1">Transcript (one turn per line: Agent: / Caller:)</label>
          <textarea
            value={transcriptText}
            onChange={(e) => setTranscriptText(e.target.value)}
            rows={7}
            className="p-3 w-full rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] font-mono text-[12px] leading-relaxed"
          />
        </div>

        <label className="flex items-start gap-2.5 p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 accent-[var(--primary)]"
          />
          <span className="type-body-sm text-[var(--ink)]">
            <strong className="inline-flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-[var(--good)]" /> Recording & evaluation consent confirmed.
            </strong>{' '}
            Kivi automatically redacts phone numbers, Aadhaar, payment cards, emails, IFSC, and OTPs before storage.
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!consent || !transcriptText.trim() || uploadCall.isPending}
            onClick={() => uploadCall.mutate()}
            className="inline-flex items-center gap-2 h-10 px-5 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            {uploadCall.isPending ? 'Redacting & evaluating…' : 'Upload & evaluate call'}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
