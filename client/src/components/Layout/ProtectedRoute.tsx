import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireSect?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requireSect = false }) => {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireSect && !user?.sectId) {
    return <Navigate to="/sect/list" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
