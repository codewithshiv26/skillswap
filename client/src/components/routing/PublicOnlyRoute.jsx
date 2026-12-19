import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import RouteSkeleton from '../layout/RouteSkeleton';

export default function PublicOnlyRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <RouteSkeleton />;
  }

  if (user) {
    return <Navigate to="/app" replace />;
  }

  return <Outlet />;
}
