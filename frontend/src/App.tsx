import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DrawerProvider } from './context/DrawerContext';
import { Monocle24Provider } from './context/Monocle24Context';
import { IcloudSignInPage } from './components/auth/IcloudSignInPage';
import { Sidebar } from './components/layout/Sidebar';
import { HomePage } from './pages/HomePage';
import { AIPage } from './pages/AIPage';
import './App.css';

function App() {
  // Check if we're on the iCloud sign-in page
  const isIcloudSignIn = window.location.pathname === '/auth/icloud';
  
  if (isIcloudSignIn) {
    return <IcloudSignInPage />;
  }

  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}

export default App;
