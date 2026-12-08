import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

export interface AppUser {
  authUid: string;
  id: number;
  email: string;
  name: string | null;
  isAdmin: boolean;
  isPremium: boolean;
  freeGenerationsRemaining: number;
  isActive: boolean;
}

interface AuthContextValue {
  user: AppUser | null;
  token: string | null;
  loading: boolean;
  syncError: string | null;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "pp_token";

function getStoredToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
function storeToken(t: string) {
  try { localStorage.setItem(TOKEN_KEY, t); } catch {}
}
function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch {}
}

async function syncWithBackend(accessToken: string): Promise<{ token: string; user: AppUser }> {
  const res = await fetch("/api/auth/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken }),
  });
  if (!res.ok) {
    let msg = "Erro ao conectar com servidor";
    try {
      const err = await res.json() as { error?: string };
      if (err?.error) msg = err.error;
    } catch {}
    throw new Error(msg);
  }
  return res.json() as Promise<{ token: string; user: AppUser }>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const logoutRef = useRef<() => Promise<void>>(undefined);
  const syncedUid = useRef<string | null>(null);

  const logout = useCallback(async () => {
    await supabase.auth.signOut().catch(() => {});
    syncedUid.current = null;
    clearToken();
    setUser(null);
    setToken(null);
  }, []);

  // Keep logout accessible via ref for use in refreshUser without circular deps
  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) return;
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      if (res.status === 401) {
        clearToken();
        setToken(null);
        setUser(null);
        toast.error("Sessão expirada. Faça login novamente.");
        await logoutRef.current?.();
        return;
      }
      if (!res.ok) { return; }
      const data = await res.json() as AppUser;
      setUser((prev) => prev ? { ...prev, ...data } : data);
    } catch {}
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        syncedUid.current = null;
        clearToken();
        setUser(null);
        setToken(null);
        setLoading(false);
        return;
      }

      // Evita sincronizar de novo a cada renovação de token do Supabase.
      if (syncedUid.current === session.user.id && getStoredToken()) return;
      syncedUid.current = session.user.id;
      setLoading(true);

      // setTimeout: o Supabase não permite chamadas ao auth dentro deste callback.
      setTimeout(async () => {
        try {
          setSyncError(null);
          const { token: appToken, user: appUser } = await syncWithBackend(session.access_token);
          storeToken(appToken);
          setToken(appToken);
          setUser({ ...appUser, authUid: session.user.id });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Erro ao conectar com servidor";
          setSyncError(msg);
          toast.error("Falha ao entrar na conta", { description: msg, duration: 8000 });
          syncedUid.current = null;
          await supabase.auth.signOut().catch(() => {});
          clearToken();
          setUser(null);
          setToken(null);
        } finally {
          setLoading(false);
        }
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Refresh user data periodically to keep premium/freeGenerations in sync (every 5 min)
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => { refreshUser(); }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [token, refreshUser]);

  return (
    <AuthContext.Provider value={{ user, token, loading, syncError, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
