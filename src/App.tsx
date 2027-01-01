import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { getDisplayName } from './lib/profile';
import { ConfigGuideScreen } from './components/ui/ConfigGuideScreen';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { AppBrandMark, BottomNav, DesktopSidebar } from './components/ui/Navigation';
import { OfflineIndicator } from './components/ui/PWAControls';
import { ToastProvider, useToast } from './components/ui/Toast';
import { AuthView } from './features/auth/AuthView';
import { DisplayNameOnboarding } from './features/auth/DisplayNameOnboarding';
import { EditDisplayNameSheet } from './features/hub/EditDisplayNameSheet';
import { HubHome } from './features/hub/HubHome';
import { AttendancePage } from './features/attendance/AttendancePage';
import { NotesPage } from './features/notes/NotesPage';
import { FinancePage } from './features/finance/FinancePage';

function AuthenticatedShell({
  session,
  displayName,
  onUserUpdated,
}: {
  session: Session;
  displayName: string;
  onUserUpdated: (updatedUser: User) => void;
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const userId = session.user.id;

  const handleSignOut = async () => {
    if (!supabase) return;
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      setSignOutConfirmOpen(false);
      setEditProfileOpen(false);
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      navigate('/', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F6F4] flex flex-col md:flex-row">
      <DesktopSidebar
        displayName={displayName}
        onEditDisplayName={() => setEditProfileOpen(true)}
        onRequestSignOut={() => setSignOutConfirmOpen(true)}
      />

      <main className="flex-1 min-w-0">
        <Routes>
          <Route
            path="/"
            element={
              <HubHome
                displayName={displayName}
                onEditDisplayName={() => setEditProfileOpen(true)}
                onRequestSignOut={() => setSignOutConfirmOpen(true)}
              />
            }
          />
          <Route path="/attendance" element={<AttendancePage userId={userId} />} />
          <Route path="/notes" element={<NotesPage userId={userId} />} />
          <Route path="/finance" element={<FinancePage userId={userId} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <BottomNav />

      <EditDisplayNameSheet
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={session.user}
        onUpdated={onUserUpdated}
      />

      <ConfirmDialog
        open={signOutConfirmOpen}
        title="ออกจากระบบ?"
        description={`คุณต้องการออกจากระบบบัญชี ${displayName} หรือไม่`}
        confirmLabel="ออกจากระบบ"
        destructive
        loading={signingOut}
        onConfirm={() => void handleSignOut()}
        onCancel={() => setSignOutConfirmOpen(false)}
      />
    </div>
  );
}

function AppContent() {
  const { showToast } = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [onboardingSignOutOpen, setOnboardingSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'USER_UPDATED' && nextSession) {
        setSession(nextSession);
      } else {
        setSession(nextSession ?? null);
      }
      setAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleUserUpdated = (updatedUser: User) => {
    setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
  };

  const handleOnboardingSignOut = async () => {
    if (!supabase) return;
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      setOnboardingSignOutOpen(false);
      if (error) {
        showToast(error.message, 'error');
      }
    } finally {
      setSigningOut(false);
    }
  };

  if (!isSupabaseConfigured) {
    return <ConfigGuideScreen />;
  }

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#F6F6F4] flex flex-col items-center justify-center gap-3">
        <AppBrandMark />
        <p className="text-sm text-[#64748B]">กำลังตรวจสอบบัญชีผู้ใช้...</p>
      </div>
    );
  }

  if (!session) {
    return <AuthView />;
  }

  const displayName = getDisplayName(session.user);
  if (!displayName) {
    return (
      <>
        <DisplayNameOnboarding
          key={`onboarding-${session.user.id}`}
          user={session.user}
          onComplete={handleUserUpdated}
          onRequestSignOut={() => setOnboardingSignOutOpen(true)}
        />
        <ConfirmDialog
          open={onboardingSignOutOpen}
          title="ออกจากระบบ?"
          description="คุณต้องการออกจากระบบเพื่อเปลี่ยนบัญชีหรือไม่"
          confirmLabel="ออกจากระบบ"
          destructive
          loading={signingOut}
          onConfirm={() => void handleOnboardingSignOut()}
          onCancel={() => setOnboardingSignOutOpen(false)}
        />
      </>
    );
  }

  // key={session.user.id} guarantees full state teardown & recreation when switching accounts
  return (
    <AuthenticatedShell
      key={session.user.id}
      session={session}
      displayName={displayName}
      onUserUpdated={handleUserUpdated}
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppContent />
        <OfflineIndicator />
      </ToastProvider>
    </BrowserRouter>
  );
}
