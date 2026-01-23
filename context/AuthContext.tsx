import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import { Profile, Pharmacy } from '../types';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  pharmacy: Pharmacy | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Ref pour suivre si c'est le premier chargement
  const isInitialLoad = useRef(true);

  const fetchProfileAndPharmacy = useCallback(async (userId: string) => {
    try {
      // Fetch Profile
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) {
        console.error('Erreur profil:', profileError);
      }

      setProfile(profileData || null);

      if (profileData?.pharmacy_id) {
        // Fetch Pharmacy
        const { data: pharmacyData, error: pharmacyError } = await supabase
          .from('pharmacies')
          .select('*')
          .eq('id', profileData.pharmacy_id)
          .maybeSingle();

        if (pharmacyError) {
          console.error('Erreur pharmacie:', pharmacyError);
        }
        setPharmacy(pharmacyData || null);
      } else {
        setPharmacy(null);
      }
    } catch (err) {
      console.error('Erreur inattendue dans fetchProfileAndPharmacy:', err);
    }
  }, []);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfileAndPharmacy(user.id);
    }
  };

  useEffect(() => {
    // 1. Récupération immédiate de la session existante
    const initializeAuth = async () => {
      try {
        const { data: { session: initialSession } } = await supabase.auth.getSession();
        
        if (initialSession) {
          setSession(initialSession);
          setUser(initialSession.user);
          // On attend le profil, mais on ajoute un timeout de sécurité
          await Promise.race([
            fetchProfileAndPharmacy(initialSession.user.id),
            new Promise(resolve => setTimeout(resolve, 5000)) // 5s max pour le profil
          ]);
        }
      } catch (err) {
        console.error("Erreur initialisation auth:", err);
      } finally {
        setLoading(false);
        isInitialLoad.current = false;
      }
    };

    initializeAuth();

    // 2. Écouter les changements d'état (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      console.log('Auth event:', event);
      
      const prevUser = user?.id;
      const newUser = currentSession?.user?.id;

      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setPharmacy(null);
        setLoading(false);
        return;
      }

      // On ne déclenche le chargement visuel QUE si l'utilisateur change réellement (login)
      if (newUser && newUser !== prevUser) {
        if (!isInitialLoad.current) setLoading(true);
        await fetchProfileAndPharmacy(newUser);
        setLoading(false);
      } 
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchProfileAndPharmacy, user?.id]);

  const signOut = async () => {
    // On n'active pas le loading ici pour permettre une sortie immédiate en cas de problème UI
    try {
      const { error } = await supabase.auth.signOut();
      if (error) console.warn("Supabase signOut error:", error);
    } catch (err) {
      console.warn("Supabase signOut exception:", err);
    } finally {
      // Force le nettoyage local quoi qu'il arrive
      setSession(null);
      setUser(null);
      setProfile(null);
      setPharmacy(null);
      localStorage.clear(); // Nettoyage de sécurité
    }
  };

  return (
    <AuthContext.Provider value={{ session, user, profile, pharmacy, loading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};