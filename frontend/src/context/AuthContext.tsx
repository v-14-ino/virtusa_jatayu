import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AUTH_TOKEN_KEY,
  extractApiErrorMessage,
  fetchMeApi,
  loginApi,
  registerApi,
} from '../api/client';
import type { AuthUser, LoginPayload, RegisterPayload } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  authLearnerId: number | null;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    window.localStorage.getItem(AUTH_TOKEN_KEY)
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLearnerId, setAuthLearnerId] = useState<number | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() =>
    Boolean(window.localStorage.getItem(AUTH_TOKEN_KEY))
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const logout = useCallback(() => {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
    setAuthLearnerId(null);
    setAuthError(null);
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setAuthLearnerId(null);
      setAuthLoading(false);
      return;
    }

    let active = true;
    const hydrate = async () => {
      setAuthLoading(true);
      try {
        const me = await fetchMeApi();
        if (!active) return;
        setUser(me.user);
        setAuthLearnerId(me.learner_id);
      } catch {
        if (!active) return;
        window.localStorage.removeItem(AUTH_TOKEN_KEY);
        setToken(null);
        setUser(null);
        setAuthLearnerId(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (payload: LoginPayload) => {
    setAuthError(null);
    try {
      const res = await loginApi(payload);
      window.localStorage.setItem(AUTH_TOKEN_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
      setAuthLearnerId(res.learner_id);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setAuthError(message);
      throw new Error(message);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setAuthError(null);
    try {
      const res = await registerApi(payload);
      window.localStorage.setItem(AUTH_TOKEN_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
      setAuthLearnerId(res.learner_id);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setAuthError(message);
      throw new Error(message);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      authLearnerId,
      authLoading,
      authError,
      clearAuthError,
      login,
      register,
      logout,
    }),
    [
      user,
      token,
      authLearnerId,
      authLoading,
      authError,
      clearAuthError,
      login,
      register,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
