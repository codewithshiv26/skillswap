import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import RouteSkeleton from '../layout/RouteSkeleton';

export default function RootRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <RouteSkeleton />;
  }

  return <Navigate to={user ? '/app' : '/login'} replace />;
}
