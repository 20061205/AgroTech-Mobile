import type { ApolloClient } from '@apollo/client';
import { useApolloClient } from '@apollo/client/react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { clearToken, getToken, setToken } from '@/services/token-storage';

import { ME } from './operations';
import type { User } from './types';

export type SessionStatus = 'loading' | 'signedIn' | 'signedOut';

type SessionState = {
  status: SessionStatus;
  user: User | null;
  /** True when a token exists but the profile could not be loaded (e.g. offline). */
  profileError: boolean;
};

type SessionValue = SessionState & {
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

const signedOut: SessionState = { status: 'signedOut', user: null, profileError: false };

/** Resolves the session from the stored token and the `me` query. */
async function loadSession(client: ApolloClient): Promise<SessionState> {
  const token = await getToken();
  if (!token) return signedOut;
  try {
    const { data } = await client.query({ query: ME, fetchPolicy: 'network-only' });
    if (data?.me) return { status: 'signedIn', user: data.me, profileError: false };
    // The server no longer accepts this token (expired or revoked).
    await clearToken();
    await client.clearStore();
    return signedOut;
  } catch {
    // Keep the session when the server is unreachable; screens show retry states.
    return { status: 'signedIn', user: null, profileError: true };
  }
}

/** Applies a loaded session, keeping the last known user when the profile request failed. */
const applySession = (next: SessionState) => (previous: SessionState) =>
  next.profileError ? { ...next, user: previous.user } : next;

export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useApolloClient();
  const [state, setState] = useState<SessionState>({ status: 'loading', user: null, profileError: false });

  useEffect(() => {
    let active = true;
    void loadSession(client).then(next => {
      if (active) setState(applySession(next));
    });
    return () => {
      active = false;
    };
  }, [client]);

  const refreshProfile = useCallback(async () => {
    setState(applySession(await loadSession(client)));
  }, [client]);

  const signIn = useCallback(
    async (token: string) => {
      await setToken(token);
      await client.resetStore();
      await refreshProfile();
    },
    [client, refreshProfile],
  );

  const signOut = useCallback(async () => {
    await clearToken();
    await client.clearStore();
    setState(signedOut);
  }, [client]);

  const value = useMemo(() => ({ ...state, signIn, signOut, refreshProfile }), [state, signIn, signOut, refreshProfile]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
