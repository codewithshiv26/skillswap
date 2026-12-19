import { useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth';
import * as userApi from '../api/users';
import { AuthContext } from './authContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const handleUnauthorized = () => {
      setUser(null);
    };

    window.addEventListener('skillswap:unauthorized', handleUnauthorized);

    userApi
      .getMe()
      .then((me) => {
        if (active) {
          setUser(me);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      window.removeEventListener('skillswap:unauthorized', handleUnauthorized);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback((payload) => authApi.register(payload), []);

  const verifyOtp = useCallback(async (payload) => {
    const data = await authApi.verifyOtp(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const resendOtp = useCallback((email) => authApi.resendOtp(email), []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session even if the server is unreachable.
    }
    setUser(null);
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await userApi.getMe();
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      verifyOtp,
      resendOtp,
      logout,
      updateUser,
      refreshMe,
    }),
    [user, loading, login, register, verifyOtp, resendOtp, logout, updateUser, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
