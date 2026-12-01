import { useEffect, useMemo, useState } from 'react';
import App from './App';
import AuthScreen from './components/AuthScreen';
import BlahajMascot from './components/BlahajMascot';
import { supabase } from './services/supabaseClient';
import { createSupabaseAdapter } from './services/storage/supabaseAdapter';
import { localStorageAdapter } from './services/storage/localStorageAdapter';
import { getBackend, setBackend } from './services/studyService';
import { useAuth } from './hooks/useAuth';

const DEVICE_MODE_KEY = 'blahaj-study:device-mode';

const Splash = ({ text = 'waking up~ ( ˘ᵕ˘ )' }) => (
  <div className="flex min-h-screen items-center justify-center bg-haj-ice">
    <BlahajMascot mood="idle" message={text} />
  </div>
);

/** No Supabase env vars → classic on-device app. */
function LocalRoot() {
  setBackend(localStorageAdapter);
  return <App account={{ mode: 'local' }} />;
}

/** Cloud: signed out → AuthScreen; signed in → App on the cloud backend. */
function CloudRoot() {
  const auth = useAuth(supabase);
  const [deviceMode, setDeviceMode] = useState(() => localStorage.getItem(DEVICE_MODE_KEY) === '1');
  const user = auth.session?.user ?? null;
  const backend = useMemo(() => (user ? createSupabaseAdapter(supabase, user) : null), [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => backend?.dispose(), [backend]);

  if (auth.loading) return <Splash />;
  if (auth.recovery && user) return <AuthScreen client={supabase} initialMode="reset" onPasswordUpdated={() => window.location.reload()} />;

  if (user && backend) {
    if (getBackend() !== backend) setBackend(backend);
    const signOut = async ({ force = false } = {}) => {
      await backend.flush();
      if (backend.pendingCount() && !force) return { pending: backend.pendingCount() };
      backend.clearCache();
      await supabase.auth.signOut();
      return { ok: true };
    };
    return <App key={user.id} account={{ mode: 'cloud', email: user.email, userId: user.id, signOut, backend }} />;
  }

  if (deviceMode) {
    setBackend(localStorageAdapter);
    return (
      <App
        key="device"
        account={{
          mode: 'local',
          canSignIn: true,
          onSignIn: () => {
            localStorage.removeItem(DEVICE_MODE_KEY);
            setDeviceMode(false);
          },
        }}
      />
    );
  }

  return (
    <AuthScreen
      client={supabase}
      onUseDevice={() => {
        localStorage.setItem(DEVICE_MODE_KEY, '1');
        setDeviceMode(true);
      }}
    />
  );
}

export default function Root() {
  return supabase ? <CloudRoot /> : <LocalRoot />;
}
