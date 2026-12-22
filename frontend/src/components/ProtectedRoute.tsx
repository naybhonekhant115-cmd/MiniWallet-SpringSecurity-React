import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types/models';

interface ProtectedRouteProps {
  allowedRoles: Role[];
}

function defaultRouteForRole(role: Role): string {
  if (role === 'ROLE_BUSINESS') return '/business';
  if (role === 'ROLE_SEC_ADMIN') return '/admin/security';
  return '/wallet';
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={defaultRouteForRole(user.role)} replace />;
  }
  return <Outlet />;
};
