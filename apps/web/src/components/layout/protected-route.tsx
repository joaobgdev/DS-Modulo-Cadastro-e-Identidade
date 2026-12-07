import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/auth-context';
import { LoadingState } from '../ui/state-feedback';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: string[];
}

export function ProtectedRoute({ children, requiredRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingState message="Verificando sessão segura..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  if (requiredRoles?.length && !requiredRoles.some((role) => user?.roles.includes(role))) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md p-6 bg-danger-subtle/40 border border-danger-line rounded-xl">
          <h2 className="text-lg font-bold text-danger-text">Acesso Restrito</h2>
          <p className="text-sm text-danger-text mt-2">
            Esta funcionalidade requer um dos cargos <strong>{requiredRoles.join(', ')}</strong>. Seus cargos atuais são <strong>{user?.roles.join(', ')}</strong>.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
