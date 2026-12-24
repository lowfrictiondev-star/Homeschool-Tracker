import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { AppProvider, useApp } from '@/lib/app-context';
import { AppShell, type TabId } from '@/components/AppShell';
import { LandingPage } from '@/pages/LandingPage';
import { Onboarding } from '@/pages/Onboarding';
import { Dashboard } from '@/pages/Dashboard';
import { JournalPage } from '@/pages/JournalPage';
import { StudentsPage } from '@/pages/StudentsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { BillingGate } from '@/pages/BillingGate';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream">
      <div className="flex items-center gap-3 text-sage-700">
        <BookOpen size={26} className="animate-pulse" />
        <span className="text-lg font-semibold">Homeschool Tracker</span>
      </div>
    </div>
  );
}

function AuthedApp() {
  const { family, loading } = useApp();
  const [tab, setTab] = useState<TabId>('home');
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (family && !family.onboarded) setShowOnboarding(true);
  }, [family]);

  if (loading) return <FullScreenLoader />;
  if (!family) return <LandingPageWrapper />;
  if (showOnboarding && !family.onboarded) {
    return <Onboarding onDone={() => setShowOnboarding(false)} />;
  }

  return (
    <AppShell tab={tab} onTab={setTab}>
      {tab === 'home' && <Dashboard onNavigate={setTab} />}
      {tab === 'journal' && <JournalPage />}
      {tab === 'reports' && <ReportsPage />}
      {tab === 'students' && <StudentsPage />}
      {tab === 'settings' && <SettingsPage onNavigate={setTab} />}
    </AppShell>
  );
}

function LandingPageWrapper() {
  const [key, setKey] = useState(0);
  return <LandingPage key={key} onDone={() => setKey((k) => k + 1)} />;
}

function Root() {
  const { user, family, loading } = useApp();

  if (loading) return <FullScreenLoader />;

  if (user && family && !family.onboarded) {
    return <OnboardingGate />;
  }
  if (user && !family) return <BillingGate />;
  if (user) {
    return <AuthedShell />;
  }
  return <LandingPage onDone={() => window.location.reload()} />;
}

function OnboardingGate() {
  return <Onboarding onDone={() => window.location.reload()} />;
}

function AuthedShell() {
  return <AuthedApp />;
}

export default function App() {
  return (
    <AppProvider>
      <Root />
    </AppProvider>
  );
}
