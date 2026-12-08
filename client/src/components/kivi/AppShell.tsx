/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  FileBarChart,
  FlaskConical,
  Info,
  Layers,
  LogOut,
  Moon,
  PhoneCall,
  Search,
  Settings,
  Shield,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useKiviAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/api';
import { Credit, KiviLogo, WhatsAppButton } from './Credit';
import { CREDIT } from '../../../../shared/credits';

const NAV_ITEMS = [
  { path: '/app', label: 'Overview', icon: BarChart3 },
  { path: '/app/calls', label: 'Calls', icon: PhoneCall },
  { path: '/app/failures', label: 'Failures', icon: Layers },
  { path: '/app/review', label: 'Review', icon: CheckSquare },
  { path: '/app/tests', label: 'Tests', icon: FlaskConical },
  { path: '/app/incidents', label: 'Incidents', icon: AlertTriangle },
  { path: '/app/agents', label: 'Agents', icon: Bot },
  { path: '/app/reports', label: 'Reports', icon: FileBarChart },
  { path: '/app/upload', label: 'Upload', icon: Upload },
  { path: '/app/clients', label: 'Clients', icon: Users },
  { path: '/app/activity', label: 'Activity', icon: Activity },
  { path: '/app/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    demoMode,
    theme,
    toggleTheme,
    logout,
    selectedClientId,
    setSelectedClientId,
    dateRangeDays,
    setDateRangeDays,
  } = useKiviAuth();
  const [location, setLocation] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: clientsData } = useQuery({
    queryKey: ['clients'],
    queryFn: () => apiFetch<{ clients: Array<{ id: number; name: string }> }>('/api/v1/clients'),
    enabled: Boolean(user?.orgId),
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{ notifications: Array<{ id: number; title: string; body: string; link: string | null; createdAt: string }> }>(
        '/api/v1/notifications',
      ),
    enabled: Boolean(user?.orgId),
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isActive = (p: string) => (p === '/app' ? location === '/app' : location.startsWith(p));

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (user?.role === 'client_viewer') {
      return ['/app', '/app/calls', '/app/failures', '/app/tests', '/app/incidents', '/app/agents', '/app/reports'].includes(item.path);
    }
    return true;
  });

  const filteredCmds = [
    ...visibleNav,
    { path: '/app/design-system', label: 'Living design system', icon: Layers },
    { path: '/app/about', label: 'About & credits', icon: Info },
    ...(user?.platformRole === 'platform_admin' ? [{ path: '/admin', label: 'Platform admin console', icon: Shield }] : []),
  ].filter((c) => c.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[var(--surface)] border-r border-[var(--line)] shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
        aria-label="Primary navigation"
      >
        <div className="h-14 px-4 border-b border-[var(--line)] flex items-center justify-between gap-2">
          <Link href="/app" className="focus-visible:outline-none">
            {collapsed ? (
              <span className="h-8 w-8 inline-flex items-center justify-center rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] font-bold">
                K
              </span>
            ) : (
              <KiviLogo size="sm" showKannada />
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                title={collapsed ? item.label : undefined}
                className={`h-10 px-3 rounded-[var(--radius-md)] flex items-center gap-3 type-body-sm font-medium transition-colors ${
                  active
                    ? 'bg-[var(--primary)]/15 text-[var(--primary)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          {user?.platformRole === 'platform_admin' && (
            <Link
              href="/admin"
              className={`h-10 px-3 mt-2 rounded-[var(--radius-md)] flex items-center gap-3 type-body-sm font-medium transition-colors ${
                location.startsWith('/admin')
                  ? 'bg-[var(--primary)]/15 text-[var(--primary)]'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              {!collapsed && <span className="truncate">Admin console</span>}
            </Link>
          )}
        </nav>

        {/* Sidebar Footer: Living style guide, About, and mydesignnexus Credit */}
        <div className="p-3 border-t border-[var(--line)] flex flex-col gap-2">
          {!collapsed && (
            <div className="flex items-center gap-3 type-label text-[var(--ink-2)]">
              <Link href="/app/design-system" className="hover:text-[var(--primary)]">
                Design system
              </Link>
              <span>·</span>
              <Link href="/app/about" className="hover:text-[var(--primary)]">
                About
              </Link>
            </div>
          )}
          {collapsed ? (
            <a
              href={CREDIT.url}
              target="_blank"
              rel="noopener noreferrer"
              title={CREDIT.line}
              aria-label={CREDIT.line}
              className="h-8 w-8 mx-auto rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--primary)] flex items-center justify-center font-mono text-[11px] font-semibold"
            >
              mdn
            </a>
          ) : (
            <Credit compact className="text-[12px]" />
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Dismissible Demo Banner */}
        {demoMode && !demoBannerDismissed && (
          <div className="bg-[var(--surface-2)] border-b border-[var(--line)] px-4 py-2 flex items-center justify-between gap-3 type-body-sm">
            <span className="text-[var(--ink-2)]">
              <strong className="text-[var(--ink)] font-semibold">Demo workspace</strong> · VoiceWorks Studio, Bengaluru · Demo plan, no billing.
            </span>
            <button
              type="button"
              onClick={() => setDemoBannerDismissed(true)}
              aria-label="Dismiss demo banner"
              className="text-[var(--ink-2)] hover:text-[var(--ink)] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Top Bar */}
        <header className="h-14 px-4 md:px-6 bg-[var(--surface)] border-b border-[var(--line)] flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <div className="md:hidden">
              <Link href="/app">
                <KiviLogo size="sm" />
              </Link>
            </div>

            {/* Client Switcher */}
            {user?.orgId && (
              <select
                aria-label="Filter by client"
                value={selectedClientId ?? ''}
                onChange={(e) => setSelectedClientId(e.target.value ? Number(e.target.value) : null)}
                className="h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm max-w-[190px] truncate"
              >
                {(!user.clientIds || user.clientIds.length !== 1) && <option value="">All clients</option>}
                {(clientsData?.clients ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {/* Date Range */}
            <select
              aria-label="Date range"
              value={dateRangeDays}
              onChange={(e) => setDateRangeDays(Number(e.target.value))}
              className="hidden sm:block h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Command Menu Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open command menu"
              className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] type-body-sm"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Jump to...</span>
              <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--paper)] border border-[var(--line)]">
                ⌘K
              </kbd>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] relative"
              >
                <Bell className="w-4 h-4" />
                {(notifData?.notifications?.length ?? 0) > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--failing)]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] kivi-shadow-1 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--line)]">
                    <span className="type-label text-[var(--ink)]">Notifications</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-[var(--ink-2)]">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
                    {(notifData?.notifications ?? []).length === 0 ? (
                      <p className="type-body-sm text-[var(--ink-2)] py-4 text-center">No recent notifications.</p>
                    ) : (
                      (notifData?.notifications ?? []).map((n) => (
                        <Link
                          key={n.id}
                          href={n.link ?? '/app'}
                          onClick={() => setNotifOpen(false)}
                          className="p-2 rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] block"
                        >
                          <div className="type-body-sm font-semibold text-[var(--ink)]">{n.title}</div>
                          <div className="type-body-sm text-[var(--ink-2)] line-clamp-2">{n.body}</div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Pill + Sign Out */}
            {user && (
              <div className="flex items-center gap-2 pl-2 border-l border-[var(--line)]">
                <div className="hidden lg:flex flex-col text-right leading-tight">
                  <span className="type-body-sm font-semibold text-[var(--ink)]">{user.name}</span>
                  <span className="type-label text-[var(--ink-2)]">{user.role.replace('_', ' ')}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    setLocation('/login');
                  }}
                  aria-label="Sign out"
                  title="Sign out"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--failing)]"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 md:px-6 py-6 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 h-16 bg-[var(--surface)] border-t border-[var(--line)] grid grid-cols-5 z-40"
      >
        {[
          { path: '/app', label: 'Overview', icon: BarChart3 },
          { path: '/app/calls', label: 'Calls', icon: PhoneCall },
          { path: '/app/failures', label: 'Failures', icon: Layers },
          { path: '/app/incidents', label: 'Incidents', icon: AlertTriangle },
          { path: '/app/about', label: 'More', icon: Info },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? 'text-[var(--primary)]' : 'text-[var(--ink-2)]'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={1.5} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Command Menu Dialog */}
      {cmdOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command menu"
          className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-20 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-[520px] rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)] kivi-shadow-2 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-[var(--line)] flex items-center gap-2">
              <Command className="w-4 h-4 text-[var(--ink-2)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to a screen..."
                className="flex-1 bg-transparent text-[var(--ink)] type-body focus:outline-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-[var(--ink-2)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto flex flex-col gap-1">
              {filteredCmds.map((c) => {
                const Icon = c.icon;
                return (
                  <button
                    key={c.path}
                    type="button"
                    onClick={() => {
                      setLocation(c.path);
                      setCmdOpen(false);
                      setCmdQuery('');
                    }}
                    className="h-10 px-3 rounded-[var(--radius-md)] flex items-center gap-3 text-left text-[var(--ink)] hover:bg-[var(--surface-2)] type-body-sm"
                  >
                    <Icon className="w-4 h-4 text-[var(--ink-2)]" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-3 border-t border-[var(--line)] bg-[var(--surface-2)] flex items-center justify-between gap-2">
              <Credit compact />
              <WhatsAppButton label="Help on WhatsApp" variant="secondary" className="h-8 px-3 text-[12px]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
