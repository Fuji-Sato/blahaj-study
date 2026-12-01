import { useEffect, useState } from 'react';

/** Supabase session state. `recovery` is true after clicking a password-reset link. */
export function useAuth(client) {
  const [state, setState] = useState({ loading: !!client, session: null, recovery: false });

  useEffect(() => {
    if (!client) return undefined;
    let alive = true;
    client.auth.getSession().then(({ data }) => alive && setState((s) => ({ ...s, loading: false, session: data.session })));
    const { data } = client.auth.onAuthStateChange((event, session) => {
      setState((s) => ({
        loading: false,
        session,
        recovery: event === 'PASSWORD_RECOVERY' ? true : event === 'USER_UPDATED' || event === 'SIGNED_OUT' ? false : s.recovery,
      }));
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  return state;
}
