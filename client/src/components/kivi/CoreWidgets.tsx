/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { bandLabel, formatScore, scoreToBand, type ScoreBand } from '../../../../shared/domain';
import { DrawPulse } from '../../motion/primitives';

export function ScoreBadge({
  score,
  band,
  size = 'md',
}: {
  score: number;
  band?: ScoreBand;
  size?: 'sm' | 'md' | 'lg';
}) {
  const b = band ?? scoreToBand(score);
  const colorVar =
    b === 'good' ? 'var(--good)' : b === 'needs_review' ? 'var(--review)' : 'var(--failing)';
  const Icon = b === 'good' ? CheckCircle2 : b === 'needs_review' ? AlertTriangle : XCircle;

  const pad = size === 'sm' ? 'px-2 py-0.5 text-[12px]' : size === 'lg' ? 'px-3 py-1.5 text-[15px]' : 'px-2.5 py-1 text-[13px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border font-semibold tabular-nums ${pad}`}
      style={{
        borderColor: `color-mix(in srgb, ${colorVar} 45%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${colorVar} 12%, transparent)`,
        color: colorVar,
      }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{formatScore(score)}</span>
      <span className="sr-only">{bandLabel(b)}</span>
    </span>
  );
}

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'good' | 'review' | 'failing' | 'primary' | 'neutral';
}) {
  const map = {
    good: 'var(--good)',
    review: 'var(--review)',
    failing: 'var(--failing)',
    primary: 'var(--primary)',
    neutral: 'var(--ink-2)',
  };
  const c = map[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] type-label border"
      style={{
        borderColor: `color-mix(in srgb, ${c} 38%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${c} 12%, transparent)`,
        color: tone === 'neutral' ? 'var(--ink)' : c,
      }}
    >
      {label}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  sublabel,
  tone,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: 'good' | 'review' | 'failing' | 'primary';
}) {
  const accent =
    tone === 'good'
      ? 'var(--good)'
      : tone === 'review'
        ? 'var(--review)'
        : tone === 'failing'
          ? 'var(--failing)'
          : tone === 'primary'
            ? 'var(--primary)'
            : 'var(--ink)';

  return (
    <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex flex-col justify-between gap-2 min-w-0">
      <span className="type-label text-[var(--ink-2)]">{label}</span>
      <span className="type-figure-xl tabular-nums truncate" style={{ color: accent }}>
        {value}
      </span>
      {sublabel && <span className="type-body-sm text-[var(--ink-2)] truncate">{sublabel}</span>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  pulseVariant = 'calm',
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  pulseVariant?: 'calm' | 'active' | 'alert';
}) {
  return (
    <header className="mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-h1 text-[var(--ink)]">{title}</h1>
          {description && <p className="type-body-sm text-[var(--ink-2)] mt-1">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <DrawPulse variant={pulseVariant} className="w-20 h-4 shrink-0" />
        <div className="h-px flex-1 bg-[var(--line)]" />
      </div>
    </header>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-10 text-center flex flex-col items-center gap-3">
      <DrawPulse variant="calm" className="w-24 h-5" />
      <h3 className="type-h3 text-[var(--ink)]">{title}</h3>
      <p className="type-body-sm text-[var(--ink-2)] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--failing)]/40 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[var(--failing)] shrink-0 mt-0.5" strokeWidth={1.5} />
        <div>
          <h3 className="type-h3 text-[var(--ink)]">Could not load this view</h3>
          <p className="type-body-sm text-[var(--ink-2)] mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)]"
        >
          <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
          Retry
        </button>
      )}
    </div>
  );
}

export function BrowserFrame({
  url = 'kivi.app/app',
  children,
  className = '',
}: {
  url?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)] kivi-shadow-2 overflow-hidden flex flex-col ${className}`}
    >
      <div className="h-10 px-4 bg-[var(--surface-2)] border-b border-[var(--line)] flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--failing)]/70" />
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--review)]/70" />
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--good)]/70" />
        </div>
        <div className="flex-1 flex justify-center">
          <span className="px-3 py-0.5 rounded-[var(--radius-sm)] bg-[var(--paper)] border border-[var(--line)] font-mono text-[12px] text-[var(--ink-2)] truncate max-w-[320px]">
            {url}
          </span>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
