import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { WifiOff, ShieldOff, LogOut, Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { UpdateProvider, useUpdates } from './contexts/UpdateContext';
import { UpdateBanner } from './components/UpdateBanner';
import { ForcedUpdateModal } from './components/ForcedUpdateModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initCapacitorPlugins, subscribeNetworkStatus } from './lib/capacitor';
import { AppShell } from './components/layout/AppShell';
import {
  LoadingRegion, Skeleton, SkeletonStatGrid, SkeletonChart, SkeletonList,
} from './components/ui';
import { ReportProblemModal, type ReportPrefill } from './components/ReportProblemModal';
import { ProfileOnboardingModal } from './components/ProfileOnboardingModal';
import { LegalAcceptanceGate } from './components/legal/LegalAcceptanceGate';
import { subscribeShakeGesture } from './lib/shakeDetector';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';
import { OverviewPage } from './pages/OverviewPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { SourcesPage } from './pages/SourcesPage';
import { ClippingJobsPage } from './pages/ClippingJobsPage';
import { ClipsLibraryPage } from './pages/ClipsLibraryPage';
import { PublishingPage } from './pages/PublishingPage';
import { SocialAccountsPage } from './pages/SocialAccountsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AIIntelligencePage } from './pages/AIIntelligencePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { LegalDocumentPage } from './pages/LegalDocumentPage';

function AppRoutes() {
  const {
    session, user, isLoading, isConfigured, profile, isRevoked, signOut, legalStatus,
  } = useAuth();
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeNetworkStatus(setIsOnline);
    return unsubscribe;
  }, []);

  useEffect(() => {
    initCapacitorPlugins(user?.id).catch(() => {
      // Capacitor plugin init failures must not crash the app.
    });
  }, [user?.id]);

  const offlineBanner = !isOnline ? (
    <div className="bg-status-error/95 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 safe-top z-50 shrink-0">
      <WifiOff size={14} />
      <span>Offline — Reconnecting when network is available. Cloud worker continues running 24/7.</span>
    </div>
  ) : null;

  if (isLoading) {
    // Boot placeholder mirrors the app shell so the first paint has no jump.
    return (
      <div className="h-full bg-bg-primary flex flex-col">
        <div className="md:hidden flex items-center justify-between gap-3 px-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-3 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <Skeleton rounding="lg" className="h-8 w-8" />
            <Skeleton rounding="full" className="h-3 w-28" />
          </div>
          <Skeleton rounding="full" className="h-8 w-8" />
        </div>
        <LoadingRegion label="Loading CLIPVERSE" className="flex-1 overflow-hidden">
          <div className="p-4 md:p-8 max-w-5xl mx-auto w-full space-y-6">
            <div className="space-y-3">
              <Skeleton rounding="xl" className="h-9 w-52 max-w-full" />
              <Skeleton rounding="full" className="h-3 w-40" />
            </div>
            <SkeletonStatGrid count={4} columns="grid-cols-2 gap-3" accentFirst />
            <SkeletonChart height={150} />
            <SkeletonList rows={3} media="avatar" lines={1} />
          </div>
        </LoadingRegion>
        <div className="md:hidden flex items-center justify-around px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-border-subtle">
          {[0, 1, 2, 3, 4].map(tab => (
            <Skeleton key={tab} rounding="lg" className="h-8 w-12" />
          ))}
        </div>
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="flex flex-col h-full">
        {offlineBanner}
        <div className="flex-1 overflow-y-auto"><SetupPage /></div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex flex-col h-full">
        {offlineBanner}
        <div className="flex-1 overflow-y-auto"><LoginPage /></div>
      </div>
    );
  }

  // An Admin can revoke access at any time; the profile is re-checked when
  // the app returns to the foreground so this cannot be bypassed by a stale cache.
  if (isRevoked) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center bg-bg-primary p-6 safe-top safe-bottom">
        {offlineBanner}
        <div className="w-20 h-20 rounded-3xl bg-status-error/10 border border-status-error/20 flex items-center justify-center mb-5">
          <ShieldOff size={34} className="text-status-error" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2 text-center">Access revoked</h1>
        <p className="text-text-secondary text-sm text-center max-w-sm leading-relaxed mb-1">
          Your CLIPVERSE account has been suspended by the Admin.
        </p>
        <p className="text-text-muted text-xs text-center max-w-sm leading-relaxed mb-6">
          {profile?.suspended_reason
            ? `Reason: ${profile.suspended_reason}`
            : 'Contact the Admin if you believe this is a mistake. Your clips and data are kept.'}
        </p>
        <button onClick={signOut} className="btn-secondary px-6">
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    );
  }

  // Block the app shell until the signed-in account has accepted the current
  // Privacy Policy and Terms & Conditions. This covers OAuth/guest first
  // login, post-confirmation signup and re-acceptance after version updates;
  // a storage/network failure must never silently let the user through.
  if (legalStatus === 'loading') {
    return (
      <div className="flex flex-col h-full">
        {offlineBanner}
        <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-bg-primary p-6">
          <Loader2 size={24} className="text-brand-accent animate-spin" />
          <p className="text-text-secondary text-sm">Checking legal acceptance…</p>
        </div>
      </div>
    );
  }

  if (legalStatus === 'required' || legalStatus === 'error') {
    return (
      <ErrorBoundary>
        <div className="flex flex-col h-full">
          {offlineBanner}
          <div className="flex-1 min-h-0">
            <LegalAcceptanceGate />
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <NotificationProvider>
        <div className="flex flex-col h-full">
          {offlineBanner}
          <div className="flex-1 min-h-0">
            <AppShell>
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/overview" element={<OverviewPage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/sources" element={<SourcesPage />} />
            <Route path="/jobs" element={<ClippingJobsPage />} />
            <Route path="/clips" element={<ClipsLibraryPage />} />
            <Route path="/publishing" element={<PublishingPage />} />
            <Route path="/social-accounts" element={<SocialAccountsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/ai-intelligence" element={<AIIntelligencePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            {profile?.role === 'admin' && (
              <Route path="/users" element={<UserManagementPage />} />
            )}
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
            </Routes>
            </AppShell>
          </div>
          <ProfileOnboardingModal />
        </div>
      </NotificationProvider>
    </ErrorBoundary>
  );
}

function UpdateAwareContent({
  reportOpen,
  reportPrefill,
  onCloseReport,
}: {
  reportOpen: boolean;
  reportPrefill: ReportPrefill | null;
  onCloseReport: () => void;
}) {
  const { forceUpdate } = useUpdates();

  // Android: an outdated APK is locked behind the non-dismissible update
  // screen. Nothing else (including the app shell and modals) renders.
  if (forceUpdate) return <ForcedUpdateModal />;

  return (
    <>
      <div className="flex flex-col h-full">
        <UpdateBanner />
        <div className="flex-1 min-h-0">
          <AppRoutes />
        </div>
      </div>
      <ReportProblemModal
        open={reportOpen}
        prefill={reportPrefill}
        onClose={onCloseReport}
      />
    </>
  );
}

function AppContent() {
  const location = useLocation();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportPrefill, setReportPrefill] = useState<ReportPrefill | null>(null);

  useEffect(() => {
    const unsubShake = subscribeShakeGesture(() => {
      setReportPrefill(null);
      setReportOpen(true);
    }, {
      isModalOpen: () => reportOpen,
    });
    const openHandler = (event: Event) => {
      const detail = (event as CustomEvent).detail as ReportPrefill;
      setReportPrefill(detail && typeof detail === 'object' ? detail : null);
      setReportOpen(true);
    };
    window.addEventListener('clipverse:open-report-modal', openHandler);
    return () => {
      unsubShake();
      window.removeEventListener('clipverse:open-report-modal', openHandler);
    };
  }, [reportOpen]);

  // Public legal documents are reachable without authentication so they can
  // serve as the OAuth branding Privacy Policy / Terms URLs.
  if (location.pathname === '/privacy') {
    return <LegalDocumentPage docType="privacy_policy" />;
  }
  if (location.pathname === '/terms') {
    return <LegalDocumentPage docType="terms_conditions" />;
  }

  return (
    <AuthProvider>
      <UpdateProvider>
        <UpdateAwareContent
          reportOpen={reportOpen}
          reportPrefill={reportPrefill}
          onCloseReport={() => setReportOpen(false)}
        />
      </UpdateProvider>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
