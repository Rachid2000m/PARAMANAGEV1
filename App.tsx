import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { isConfigured } from './lib/supabase';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import AuthPage from './pages/Auth';
import Products from './pages/Products';
import Sales from './pages/Sales';
import Suppliers from './pages/Suppliers';
import Stock from './pages/Stock';
import SetupPharmacy from './pages/SetupPharmacy';
import { AlertTriangle, Loader2, LogOut, RefreshCcw } from 'lucide-react';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, pharmacy, loading } = useAuth();
  const [showRetry, setShowRetry] = useState(false);

  // Affiche un bouton de secours après 3 secondes de chargement
  useEffect(() => {
    let timer: number;
    if (loading) {
      timer = window.setTimeout(() => setShowRetry(true), 3000);
    } else {
      setShowRetry(false);
    }
    return () => clearTimeout(timer);
  }, [loading]);

  const handleForceLogout = () => {
    // Nettoyage forcé du stockage local pour supprimer les tokens invalides
    localStorage.clear();
    sessionStorage.clear();
    window.location.reload();
  };

  const handleReload = () => {
    window.location.reload();
  };

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-gray-50 text-emerald-600 p-6">
        <Loader2 className="h-10 w-10 animate-spin mb-4" />
        <p className="text-gray-500 text-sm font-medium">Chargement de votre session...</p>
        
        {showRetry && (
          <div className="mt-8 flex flex-col items-center space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <p className="text-xs text-gray-400 text-center max-w-xs">
              La connexion avec le serveur prend du temps.
            </p>
            <div className="flex space-x-3">
              <button 
                type="button"
                onClick={handleReload}
                className="flex items-center px-4 py-2 bg-white border border-gray-200 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 shadow-sm transition-colors cursor-pointer"
              >
                <RefreshCcw className="h-4 w-4 mr-2" /> Actualiser
              </button>
              <button 
                type="button"
                onClick={handleForceLogout}
                className="flex items-center px-4 py-2 bg-red-50 border border-red-100 rounded-md text-sm font-medium text-red-600 hover:bg-red-100 shadow-sm transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4 mr-2" /> Déconnexion
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!session) return <Navigate to="/auth" replace />;
  
  // Si on est connecté mais que la pharmacie n'a pas été créée
  if (!pharmacy) {
    return <SetupPharmacy />;
  }
  
  return <Layout>{children}</Layout>;
};

const AppRoutes = () => {
  const { session } = useAuth();
  
  return (
    <Routes>
      <Route path="/auth" element={session ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute><Products /></ProtectedRoute>} />
      <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
      <Route path="/suppliers" element={<ProtectedRoute><Suppliers /></ProtectedRoute>} />
      <Route path="/stock" element={<ProtectedRoute><Stock /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const MissingConfigScreen = () => (
  <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
    <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
      <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100 mb-4">
        <AlertTriangle className="h-6 w-6 text-yellow-600" />
      </div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">Configuration Manquante</h2>
      <p className="text-gray-600 mb-6 text-sm">
        Pour démarrer l'application, vous devez configurer les variables d'environnement Supabase.
      </p>
      
      <div className="bg-gray-100 rounded p-4 text-left text-xs font-mono mb-6 overflow-x-auto">
        <p className="text-gray-500 mb-2">Créez un fichier <span className="text-gray-900 font-bold">.env</span> à la racine :</p>
        <div className="text-gray-800">
          VITE_SUPABASE_URL=votre_url_supabase<br/>
          VITE_SUPABASE_ANON_KEY=votre_clé_anon
        </div>
      </div>

      <button 
        onClick={() => window.location.reload()}
        className="w-full bg-emerald-600 text-white rounded-md py-2 text-sm font-medium hover:bg-emerald-700 transition-colors"
      >
        Recharger l'application
      </button>
    </div>
  </div>
);

const App: React.FC = () => {
  if (!isConfigured) {
    return <MissingConfigScreen />;
  }

  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
};

export default App;