import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { getFamily } from '@/lib/db';
import type { Family } from '@/lib/types';
import type { User } from '@supabase/supabase-js';

interface AppContextValue {
  user: User | null;
  family: Family | null;
  loading: boolean;
  refreshFamily: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshFamily = useCallback(async () => {
    try {
      const f = await getFamily();
      setFamily(f);
    } catch {
      setFamily(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      if (session?.user) await refreshFamily();
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        if (!mounted) return;
        setUser(session?.user ?? null);
        if (session?.user) {
          await refreshFamily();
        } else {
          setFamily(null);
        }
      })();
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [refreshFamily]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setFamily(null);
  }, []);

  return (
    <AppContext.Provider value={{ user, family, loading, refreshFamily, signOut }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
