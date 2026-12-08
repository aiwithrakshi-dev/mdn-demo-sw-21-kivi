/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { Suspense, lazy } from 'react';
import { Route, Switch, Redirect } from 'wouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider, useKiviAuth } from './contexts/AuthContext';
import NotFound from './pages/NotFound';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const InvitePage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.InvitePage })));

const GuidesPage = lazy(() => import('./pages/PublicExtraPages').then((m) => ({ default: m.GuidesPage })));
const SharedReportPage = lazy(() => import('./pages/PublicExtraPages').then((m) => ({ default: m.SharedReportPage })));
const LegalPage = lazy(() => import('./pages/PublicExtraPages').then((m) => ({ default: m.LegalPage })));

const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const CallsPage = lazy(() => import('./pages/CallsPage'));
const CallReplayPage = lazy(() => import('./pages/CallReplayPage'));
const FailuresPage = lazy(() => import('./pages/FailuresPage'));
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage'));
const TestsPage = lazy(() => import('./pages/TestsPage'));
const IncidentsPage = lazy(() => import('./pages/IncidentsPage'));
const AgentsPage = lazy(() => import('./pages/AgentsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ClientsPage = lazy(() => import('./pages/ClientsPage'));
const UploadPage = lazy(() => import('./pages/UploadPage'));

const ActivityPage = lazy(() => import('./pages/SettingsAndMiscPages').then((m) => ({ default: m.ActivityPage })));
const SettingsPage = lazy(() => import('./pages/SettingsAndMiscPages').then((m) => ({ default: m.SettingsPage })));
const DesignSystemPage = lazy(() => import('./pages/SettingsAndMiscPages').then((m) => ({ default: m.DesignSystemPage })));
const AboutPage = lazy(() => import('./pages/SettingsAndMiscPages').then((m) => ({ default: m.AboutPage })));
const AdminPage = lazy(() => import('./pages/SettingsAndMiscPages').then((m) => ({ default: m.AdminPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

function PageLoader() {
  return (
    <div className="min-h-screen bg-[var(--paper)] flex items-center justify-center">
      <div className="text-[13px] font-mono text-[var(--ink-2)]">Loading Kivi…</div>
    </div>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, loading } = useKiviAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Redirect to="/login" />;
  return <Component />;
}

function AdminRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, loading } = useKiviAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Redirect to="/login" />;
  if (user.platformRole !== 'platform_admin') return <Redirect to="/app" />;
  return <Component />;
}

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        {/* Public routes */}
        <Route path="/" component={LandingPage} />
        <Route path="/guides" component={GuidesPage} />
        <Route path="/r/:token" component={SharedReportPage} />
        <Route path="/privacy">{() => <LegalPage kind="privacy" />}</Route>
        <Route path="/terms">{() => <LegalPage kind="terms" />}</Route>

        {/* Auth routes */}
        <Route path="/login" component={LoginPage} />
        <Route path="/signup" component={SignupPage} />
        <Route path="/forgot-password" component={ForgotPasswordPage} />
        <Route path="/reset-password/:token" component={ResetPasswordPage} />
        <Route path="/invite/:token" component={InvitePage} />
        <Route path="/onboarding">{() => <ProtectedRoute component={OverviewPage} />}</Route>

        {/* App routes */}
        <Route path="/app">{() => <ProtectedRoute component={OverviewPage} />}</Route>
        <Route path="/app/calls">{() => <ProtectedRoute component={CallsPage} />}</Route>
        <Route path="/app/calls/:id">{() => <ProtectedRoute component={CallReplayPage} />}</Route>
        <Route path="/app/failures">{() => <ProtectedRoute component={FailuresPage} />}</Route>
        <Route path="/app/review">{() => <ProtectedRoute component={ReviewQueuePage} />}</Route>
        <Route path="/app/tests">{() => <ProtectedRoute component={TestsPage} />}</Route>
        <Route path="/app/tests/:id">{() => <ProtectedRoute component={TestsPage} />}</Route>
        <Route path="/app/incidents">{() => <ProtectedRoute component={IncidentsPage} />}</Route>
        <Route path="/app/incidents/:id">{() => <ProtectedRoute component={IncidentsPage} />}</Route>
        <Route path="/app/agents">{() => <ProtectedRoute component={AgentsPage} />}</Route>
        <Route path="/app/agents/:id">{() => <ProtectedRoute component={AgentsPage} />}</Route>
        <Route path="/app/reports">{() => <ProtectedRoute component={ReportsPage} />}</Route>
        <Route path="/app/clients">{() => <ProtectedRoute component={ClientsPage} />}</Route>
        <Route path="/app/upload">{() => <ProtectedRoute component={UploadPage} />}</Route>
        <Route path="/app/activity">{() => <ProtectedRoute component={ActivityPage} />}</Route>
        <Route path="/app/settings">{() => <ProtectedRoute component={SettingsPage} />}</Route>
        <Route path="/app/design-system">{() => <ProtectedRoute component={DesignSystemPage} />}</Route>
        <Route path="/app/about">{() => <ProtectedRoute component={AboutPage} />}</Route>

        {/* Platform Admin */}
        <Route path="/admin">{() => <AdminRoute component={AdminPage} />}</Route>

        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster position="bottom-right" />
            <Router />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
