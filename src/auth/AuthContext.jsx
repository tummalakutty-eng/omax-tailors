import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { supabase, supabaseAuthStorageKey } from "../services/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (active) {
        if (event === "INITIAL_SESSION") return;
        setSession(nextSession);
        setAuthError("");
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      setSession(data?.session || null);
      setLoading(false);
    }).catch((error) => {
      if (!active) return;
      setAuthError(error.message || "Unable to restore the saved session.");
      setSession(null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(() => ({
    session,
    user: session?.user || null,
    loading,
    authError,
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (import.meta.env.DEV) {
        console.debug("[OMAX auth] signInWithPassword:", {
          hasError: Boolean(error),
          errorMessage: error?.message || null,
          hasSession: Boolean(data?.session),
          storageKey: supabaseAuthStorageKey,
        });
      }
      if (error) throw error;
      if (!data.session) {
        throw new Error("Login succeeded without a session.");
      }
      setSession(data.session);
      setAuthError("");
      const restored = await supabase.auth.getSession();
      if (import.meta.env.DEV) {
        console.debug("[OMAX auth] getSession immediately after login:", {
          hasError: Boolean(restored.error),
          hasSession: Boolean(restored.data?.session),
          storageKeyPresent: Boolean(localStorage.getItem(supabaseAuthStorageKey)),
        });
      }
      if (restored.error) throw restored.error;
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setSession(null);
    },
    async resetPassword(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) throw error;
    },
    async updatePassword(password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
  }), [session, loading, authError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
