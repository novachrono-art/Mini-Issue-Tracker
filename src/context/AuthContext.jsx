import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient } from '../api/client.js';

const AuthContext = createContext(null);

/**
 * AuthProvider
 * -----------------------------------------------------------------------------
 * Separates authentication state & HttpOnly cookie lifecycle from UI rendering.
 * Never reads or stores JWTs in localStorage/sessionStorage.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState(null);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  // Verify existing HttpOnly session cookie on initial mount
  useEffect(() => {
    let isMounted = true;

    async function bootstrapSession() {
      try {
        const res = await apiClient.getMe();
        if (isMounted) {
          setUser(res?.data?.user ?? null);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsBootstrapping(false);
        }
      }
    }

    bootstrapSession();

    const unsubscribe = apiClient.onUnauthorized(() => {
      setUser(null);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    setIsSubmitting(true);
    setAuthError(null);
    try {
      const res = await apiClient.login({ email, password });
      const authenticatedUser = res?.data?.user ?? null;
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (error) {
      setAuthError(error.message || 'Unable to sign in.');
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    setIsSubmitting(true);
    setAuthError(null);
    try {
      const res = await apiClient.register({ name, email, password });
      const registeredUser = res?.data?.user ?? null;
      setUser(registeredUser);
      return registeredUser;
    } catch (error) {
      setAuthError(error.message || 'Unable to create account.');
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsSubmitting(true);
    setAuthError(null);
    try {
      await apiClient.logout();
    } finally {
      setUser(null);
      setIsSubmitting(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loading: isBootstrapping,
      isBootstrapping,
      isSubmitting,
      authError,
      login,
      register,
      logout,
      clearError,
    }),
    [user, isBootstrapping, isSubmitting, authError, login, register, logout, clearError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Custom hook to consume AuthContext safely.
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}

/**
 * ProtectedRoute Wrapper
 * -----------------------------------------------------------------------------
 * Guards authenticated views without exposing protected UI before session checks
 * complete. Renders `fallback` when unauthenticated.
 *
 * @param {{ children: import('react').ReactNode, fallback?: import('react').ReactNode }} props
 */
export function ProtectedRoute({ children, fallback = null }) {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-32 w-full bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return fallback;
  }

  return children;
}

export default AuthContext;
