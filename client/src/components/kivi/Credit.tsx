/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { APP_NAME, APP_NAME_KANNADA, CREDIT } from '../../../../shared/credits';

export function KiviLogo({
  size = 'md',
  showKannada = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showKannada?: boolean;
}) {
  const tileSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';
  const textClass =
    size === 'sm'
      ? 'text-[15px] font-bold tracking-tight'
      : size === 'lg'
        ? 'text-[22px] font-bold tracking-tight'
        : 'text-[17px] font-bold tracking-tight';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span
        className={`${tileSize} inline-flex items-center justify-center rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 20" fill="none" className="w-5 h-4">
          <path
            d="M2 10H7L10 4L14 16L18 7L20.5 10H26"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="inline-flex items-baseline gap-1.5">
        <span className={`${textClass} text-[var(--ink)]`}>{APP_NAME}</span>
        {showKannada && (
          <span className="text-[13px] font-semibold text-[var(--ink-2)]">{APP_NAME_KANNADA}</span>
        )}
      </span>
    </span>
  );
}

export function Credit({
  compact = false,
  poweredByOnly = false,
  className = '',
}: {
  compact?: boolean;
  poweredByOnly?: boolean;
  className?: string;
}) {
  if (poweredByOnly) {
    return (
      <div className={`type-body-sm text-[var(--ink-2)] ${className}`}>
        <span>{CREDIT.poweredBy}</span>
      </div>
    );
  }

  return (
    <div
      className={`type-body-sm text-[var(--ink-2)] flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}
      data-testid="mydesignnexus-credit"
    >
      <span>
        Design &amp; developed by{' '}
        <a
          href={CREDIT.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--ink)] underline underline-offset-4 hover:text-[var(--primary)] transition-colors"
        >
          {CREDIT.name}
        </a>
        {!compact && (
          <>
            {' — '}
            <a
              href={CREDIT.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ink-2)] hover:text-[var(--primary)] transition-colors"
            >
              {CREDIT.url}
            </a>
          </>
        )}
      </span>
      {!compact && (
        <span className="inline-flex items-center gap-1.5">
          <span>{CREDIT.contact.label}:</span>
          <a
            href={CREDIT.contact.link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with mydesignnexus on WhatsApp"
            className="text-[var(--ink)] font-mono hover:text-[var(--primary)] transition-colors"
          >
            {CREDIT.contact.whatsapp}
          </a>
        </span>
      )}
    </div>
  );
}

export function WhatsAppButton({
  label = `WhatsApp ${CREDIT.contact.whatsapp}`,
  variant = 'primary',
  className = '',
}: {
  label?: string;
  variant?: 'primary' | 'secondary';
  className?: string;
}) {
  const styles =
    variant === 'primary'
      ? 'bg-[var(--primary)] text-[var(--on-primary)] hover:opacity-90'
      : 'bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] hover:border-[var(--primary)]';

  return (
    <a
      href={CREDIT.contact.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with mydesignnexus on WhatsApp"
      className={`inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[var(--radius-md)] type-body-sm font-semibold transition-colors ${styles} ${className}`}
    >
      <MessageCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
      <span>{label}</span>
    </a>
  );
}

export function PhoneContactLink({ className = '' }: { className?: string }) {
  return (
    <a
      href={CREDIT.contact.tel}
      className={`inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium hover:border-[var(--primary)] transition-colors ${className}`}
    >
      <Phone className="w-4 h-4 shrink-0" strokeWidth={1.5} />
      <span className="font-mono">{CREDIT.contact.whatsapp}</span>
    </a>
  );
}

export function FloatingWhatsApp() {
  return (
    <a
      href={CREDIT.contact.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with mydesignnexus on WhatsApp"
      title={`Chat on WhatsApp (${CREDIT.contact.whatsapp})`}
      className="fixed bottom-6 right-6 z-40 h-14 w-14 rounded-full bg-[var(--primary)] text-[var(--on-primary)] kivi-shadow-2 flex items-center justify-center hover:scale-105 transition-transform"
    >
      <MessageCircle className="w-6 h-6" strokeWidth={1.75} />
    </a>
  );
}
