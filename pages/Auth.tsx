import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Pill, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const AuthPage: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [pharmacyName, setPharmacyName] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    // Nettoyage agressif : suppression espaces et minuscules
    const cleanEmail = email.trim().toLowerCase();

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
      navigate('/');
    } catch (err: any) {
      console.error("Login error:", err);
      const msg = err.message || "";
      
      if (msg === "Invalid login credentials") {
        setError("Email ou mot de passe incorrect.");
      } else if (msg.toLowerCase().includes("email") && msg.toLowerCase().includes("invalid")) {
        setError("Adresse email invalide. Vérifiez le format (ex: nom@domaine.com).");
      } else {
        setError(msg || "Erreur de connexion");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim().toLowerCase();

    try {
      // 1. Sign Up User
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName, // Store in metadata as backup
          }
        }
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Erreur lors de la création de l'utilisateur");

      // IMPORTANT: Check if email confirmation is required
      // If session is null, it means email confirmation is enabled and required
      if (authData.user && !authData.session) {
        setSuccessMessage("Compte créé avec succès ! Veuillez vérifier vos emails pour confirmer votre inscription avant de vous connecter.");
        setIsLogin(true); // Switch back to login mode
        return;
      }

      // If we have a session, we can proceed to create the pharmacy and profile
      const userId = authData.user.id;

      // 2. Create Pharmacy (Tenant)
      const { data: pharmData, error: pharmError } = await supabase
        .from('pharmacies')
        .insert({ nom: pharmacyName })
        .select()
        .single();

      if (pharmError) throw pharmError;

      // 3. Create Profile linked to Pharmacy
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: userId,
          pharmacy_id: pharmData.id,
          full_name: fullName,
          role: 'admin'
        });

      if (profileError) throw profileError;

      navigate('/');
      
    } catch (err: any) {
      console.error("Register error:", err);
      const msg = err.message || "";

      if (msg.toLowerCase().includes("email") && msg.toLowerCase().includes("invalid")) {
        setError("Adresse email invalide. Vérifiez le format (ex: nom@domaine.com).");
      } else if (msg.includes("already registered")) {
        setError("Cette adresse email est déjà utilisée.");
      } else {
        setError(msg || "Erreur lors de l'inscription");
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-emerald-100 p-3 rounded-full">
            <Pill className="h-10 w-10 text-emerald-600" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
          {isLogin ? 'Connexion Parapharmacie' : 'Créer un nouveau compte'}
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          {isLogin ? "Vous n'avez pas encore de logiciel ?" : "Vous avez déjà un compte ?"}
          <button
            onClick={toggleMode}
            className="ml-2 font-medium text-emerald-600 hover:text-emerald-500 underline focus:outline-none"
          >
            {isLogin ? "Créer ma parapharmacie" : "Me connecter"}
          </button>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 rounded-md p-4 flex items-start">
              <AlertCircle className="h-5 w-5 text-red-400 mt-0.5 mr-2 shrink-0" />
              <span className="text-sm text-red-700">{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 bg-green-50 border border-green-200 rounded-md p-4 flex items-start">
              <CheckCircle2 className="h-5 w-5 text-green-400 mt-0.5 mr-2 shrink-0" />
              <span className="text-sm text-green-700">{successMessage}</span>
            </div>
          )}

          <form className="space-y-6" onSubmit={isLogin ? handleLogin : handleRegister}>
            {!isLogin && (
              <>
                <div>
                  <label htmlFor="pharmacyName" className="block text-sm font-medium text-gray-700">
                    Nom de la Parapharmacie
                  </label>
                  <div className="mt-1">
                    <input
                      id="pharmacyName"
                      name="pharmacyName"
                      type="text"
                      required
                      placeholder="Ex: Para Santé Agdal"
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">
                    Votre Nom Complet
                  </label>
                  <div className="mt-1">
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      required
                      placeholder="Ex: Dr. Alami"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Adresse Email
              </label>
              <div className="mt-1">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="contact@exemple.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setEmail(email.trim())}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Mot de passe
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? <Loader2 className="animate-spin h-5 w-5" /> : (isLogin ? 'Se connecter' : "Créer mon compte")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;