import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import SnowFall from './components/SnowFall';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { FarmsProvider } from './hooks/useFarms';
import LandingPage from './pages/LandingPage';

const RegisterFarmPage = lazy(() => import('./pages/RegisterFarmPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const WeatherAnalyticsPage = lazy(() => import('./pages/WeatherAnalyticsPage'));
const AlertsIntegrationPage = lazy(() => import('./pages/AlertsIntegrationPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));

const ROUTE_TITLE_KEYS = {
  '/': 'meta.titles.home',
  '/login': 'meta.titles.login',
  '/register': 'meta.titles.register',
  '/dashboard': 'meta.titles.dashboard',
  '/weather': 'meta.titles.weather',
  '/alerts': 'meta.titles.alerts',
};

function DocumentTitleUpdater() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  useEffect(() => {
    const baseRoute = pathname.startsWith('/alerts') ? '/alerts' : pathname;
    const titleKey = ROUTE_TITLE_KEYS[baseRoute];
    document.title = titleKey ? t(titleKey) : 'Frost Guard';
  }, [pathname, t]);
  return null;
}

function PageFallback() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 text-center text-[14px] font-medium text-slate-600">
      {t('meta.loadingView')}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <AuthProvider>
          <FarmsProvider>
            <DocumentTitleUpdater />
            <SnowFall />
            <Layout>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    path="/register"
                    element={
                      <ProtectedRoute>
                        <RegisterFarmPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/weather"
                    element={
                      <ProtectedRoute>
                        <WeatherAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/alerts"
                    element={
                      <ProtectedRoute>
                        <AlertsIntegrationPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/alerts/:farmId"
                    element={
                      <ProtectedRoute>
                        <AlertsIntegrationPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="*" element={<LandingPage />} />
                </Routes>
              </Suspense>
            </Layout>
          </FarmsProvider>
        </AuthProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
