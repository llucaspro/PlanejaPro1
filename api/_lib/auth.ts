import jwt from "jsonwebtoken";

function getSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.SESSION_SECRET;
  if (!secret) throw new Error("JWT_SECRET não configurado");
  return secret;
}

export interface JwtPayload {
  userId: number;
  email: string;
  name: string | null;
  isAdmin: boolean;
  isPremium: boolean;
  freeGenerationsRemaining: number;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, getSecret(), { expiresIn: "24h" });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, getSecret()) as JwtPayload;
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  return getAdminEmails().includes(email.toLowerCase());
}

export async function verifySupabaseToken(accessToken: string): Promise<{ uid: string; email: string; name: string | null }> {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase não configurado no servidor");

  const res = await fetch(`${url.replace(/\/$/, "")}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Sessão inválida ou expirada");

  const user = await res.json() as {
    id?: string; email?: string; email_confirmed_at?: string | null;
    user_metadata?: { name?: string };
  };
  if (!user.id || !user.email) throw new Error("Usuário não encontrado");
  // Obrigatório: contas antigas e admins são reconhecidos pelo email.
  if (!user.email_confirmed_at) throw new Error("Confirme seu email antes de entrar");

  return { uid: user.id, email: user.email.toLowerCase(), name: user.user_metadata?.name || null };
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 2048) return null;
  return token;
}
