import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import { SocketContext } from './socketContext';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setSocket(null);
      return undefined;
    }

    const instance = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: false,
      reconnection: true,
    });
    let refreshing = false;

    const handleConnectError = async (error) => {
      if (error?.message !== 'UNAUTHORIZED' || refreshing) {
        return;
      }
      refreshing = true;
      try {
        await api.post('/auth/refresh', null, { skipAuthRefresh: true });
        instance.connect();
      } catch {
        // Refresh failed; the HTTP interceptor handles redirecting to sign-in.
      } finally {
        refreshing = false;
      }
    };

    instance.on('connect_error', handleConnectError);
    instance.connect();
    setSocket(instance);

    return () => {
      instance.off('connect_error', handleConnectError);
      instance.disconnect();
      setSocket((current) => (current === instance ? null : current));
    };
  }, [userId]);

  const value = useMemo(() => ({ socket }), [socket]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
