import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { supabase } from './lib/supabase';
import { DrawerProvider } from './context/DrawerContext';
import { Monocle24Provider } from './context/Monocle24Context';
import { IcloudSignInPage } from './components/auth/IcloudSignInPage';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';
import { Sidebar } from './components/layout/Sidebar';
import { HomePage } from './pages/HomePage';
import { AIPage } from './pages/AIPage';
import './App.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-subtle">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  // Check if we're on the iCloud sign-in page
  const isIcloudSignIn = window.location.pathname === '/auth/icloud';
  
  if (isIcloudSignIn) {
    return <IcloudSignInPage />;
  }

  // Handle OAuth callback - Supabase redirects here after authentication
  useEffect(() => {
    const handleAuthCallback = async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (session && !error) {
        // User is authenticated, redirect will happen via ProtectedRoute
        // Clear any hash fragments from the URL
        if (window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname);
        }
      }
    };
    
    handleAuthCallback();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <DrawerProvider>
                <Monocle24Provider>
                  <div className="flex h-screen bg-subtle py-1.5 pr-1.5">
                    <Sidebar />
                    <div className="flex-1 flex flex-col overflow-hidden bg-subtle">
                      <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/ai" element={<AIPage />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </div>
                  </div>
                </Monocle24Provider>
              </DrawerProvider>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
