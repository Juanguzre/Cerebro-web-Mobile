// context/AuthProvider.tsx

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { type AuthSession, type SessionUser } from '@/domain/auth/types';
import { authRepository, rememberMeStorage, sudokuMigration } from '@/services/instances';

type LoginCredentials = {
  email: string;
  password: string;
  [key: string]: unknown;
};

type SignupPayload = {
  email: string;
  password: string;
  name?: string;
  [key: string]: unknown;
};

type AuthContextValue = {
  session: AuthSession | null;
  user: SessionUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isVerified: boolean | undefined;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthSession>;
  refreshSession: () => Promise<AuthSession | null>;
  signup: (payload: SignupPayload) => Promise<{
    session: AuthSession | null;
  }>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const sessionRef = useRef(session);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    let mounted = true;

    async function bootstrapAuth() {
      try {
        const restored = await authRepository.restoreSession();

        if (restored) {
          if (mounted) setSession(restored);
          return;
        }

        const remembered = await rememberMeStorage.getRememberedCredentials();

        if (remembered) {
          try {
            const relogged = await authRepository.login({
              email: remembered.email,
              password: remembered.password,
            });

            if (mounted) setSession(relogged);
            return;
          } catch {
            await rememberMeStorage.clearRememberedCredentials();
          }
        }

        if (mounted) setSession(null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    void bootstrapAuth();

    return () => {
      mounted = false;
    };
  }, []);


  const login = useCallback(async (credentials: LoginCredentials) => {
    const hydrated = await authRepository.login(credentials);
    setSession(hydrated);
    const accessToken = hydrated.c1AccessToken || hydrated.accessToken;
    if (accessToken) {
      void sudokuMigration.migrateLocalProgress(accessToken);
    }
    return hydrated;
  }, []);

  const signup = useCallback(async (payload: SignupPayload) => {
    const { session: hydrated } = await authRepository.signup(payload);
    if (hydrated) setSession(hydrated);
    return { session: hydrated };
  }, []);

  const refreshSession = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return null;

    const hydrated = await authRepository.refreshSession(current);
    setSession(hydrated);
    return hydrated;
  }, []);

  const logout = useCallback(async () => {
    const accessToken =
      sessionRef.current?.c1AccessToken ||
      sessionRef.current?.accessToken ||
      '';

    await authRepository.logout(accessToken);
    await rememberMeStorage.clearRememberedCredentials();
    setSession(null);
  }, []);


  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: (session?.user as SessionUser | null) ?? null,
      accessToken: session?.c1AccessToken || session?.accessToken || null,
      isAuthenticated: Boolean(session?.c1AccessToken),
      isVerified: session?.user?.isVerified as boolean | undefined,
      isLoading,
      login,
      signup,
      refreshSession,
      logout,
    }),
    [session, isLoading, login, signup, refreshSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}
