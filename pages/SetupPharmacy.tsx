import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Pill, Save, LogOut, Loader2 } from 'lucide-react';

const SetupPharmacy: React.FC = () => {
  const { user, signOut, refreshProfile } = useAuth();
  const [pharmacyName, setPharmacyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setLoading(true);
    setError(null);

    try {
      // 1. Créer la pharmacie
      const { data: pharmData, error: pharmError } = await supabase
        .from('pharmacies')
        .insert({ nom: pharmacyName })
        .select()
        .single();

      if (pharmError) throw pharmError;

      // 2. Créer ou mettre à jour le profil (upsert au cas où)
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          pharmacy_id: pharmData.id,
          full_name: fullName,
          role: 'admin'
        });

      if (profileError) throw profileError;

      // 3. Rafraîchir le contexte global
      await refreshProfile();
      
    } catch (err: any) {
      console.error("Erreur de configuration:", err);
      setError(err.message || "Une erreur est survenue lors de la création de votre espace.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="flex justify-center">
          <div className="bg-orange-100 p-3 rounded-full">
            <Pill className="h-10 w-10 text-orange-600" />
          </div>
        </div>
        <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
          Finaliser votre installation
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Votre compte est prêt, nous avons juste besoin de quelques détails sur votre parapharmacie.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm flex items-center">
              <Pill className="h-4 w-4 mr-2 rotate-45" /> {error}
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSetup}>
            <div>
              <label htmlFor="pharmacyName" className="block text-sm font-medium text-gray-700">
                Nom de la Parapharmacie
              </label>
              <input
                id="pharmacyName"
                type="text"
                required
                value={pharmacyName}
                onChange={(e) => setPharmacyName(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                placeholder="Ex: Para Beauté & Santé"
              />
            </div>

            <div>
              <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">
                Nom Complet du Gérant
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                placeholder="Ex: Dr. Sarah Alami"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin h-5 w-5" /> : (
                <>
                  <Save className="h-4 w-4 mr-2" /> Créer mon espace
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-100">
            <button
              onClick={() => signOut()}
              className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none"
            >
              <LogOut className="h-4 w-4 mr-2" /> Se déconnecter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SetupPharmacy;