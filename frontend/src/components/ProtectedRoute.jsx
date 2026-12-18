import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function ProtectedRoute({ children }) {
  const { authConfigured, authLoading, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (!authConfigured) {
    return children;
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm font-medium text-[#5c6855]">
        {t('auth.loadingSession')}
      </div>
    );
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search || ''}`;
    return <Navigate to="/login" replace state={{ from: returnTo }} />;
  }

  return children;
}
