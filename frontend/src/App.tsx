import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AppShell } from "./components/AppShell";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { AddServicePage } from "./pages/AddServicePage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HistoryPage } from "./pages/HistoryPage";
import { HomePage } from "./pages/HomePage";
import { InsightsPage } from "./pages/InsightsPage";
import { LandingPage } from "./pages/LandingPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { PreparePage } from "./pages/PreparePage";
import { RemindersPage } from "./pages/RemindersPage";
import { SettingsPage } from "./pages/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 30,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f8fd] text-sm text-slate-500">
        Loading your home…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return <Outlet />;
}

function ShellLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/app/onboarding" element={<OnboardingPage />} />
                <Route path="/app" element={<ShellLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="vault" element={<HistoryPage />} />
                  <Route path="services/new" element={<AddServicePage />} />
                  <Route path="reminders" element={<RemindersPage />} />
                  <Route path="planner" element={<InsightsPage />} />
                  <Route path="brief" element={<PreparePage />} />
                  <Route path="home" element={<HomePage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  {/* Backwards-compatible route aliases */}
                  <Route path="history" element={<Navigate to="/app/vault" replace />} />
                  <Route path="insights" element={<Navigate to="/app/planner" replace />} />
                  <Route path="prepare" element={<Navigate to="/app/brief" replace />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
