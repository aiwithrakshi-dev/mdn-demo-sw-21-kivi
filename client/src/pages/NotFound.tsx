/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useEffect } from 'react';
import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { APP_NAME } from '../../../shared/credits';
import { DrawPulse } from '../motion/primitives';

const NOT_FOUND_PATH = '/404';

export default function NotFound() {
  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);

    if (window.location.pathname.replace(/\/$/, '') !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }
    return () => robots.remove();
  }, []);

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-8 text-center">
        <div className="flex justify-center mb-4">
          <DrawPulse variant="calm" className="w-24 h-5" />
        </div>
        <div className="font-mono text-[13px] text-[var(--ink-2)] mb-1">404</div>
        <h1 className="type-h2 text-[var(--ink)] mb-2">Page not found</h1>
        <p className="type-body-sm text-[var(--ink-2)] mb-6">
          This route does not exist in {APP_NAME}. Return to the landing page or your monitoring workspace.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--primary-ink)] type-body-sm font-semibold"
          >
            Open workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
