import type { VercelRequest, VercelResponse } from "@vercel/node";
import { eq, ilike } from "drizzle-orm";
import { getDb, usersTable, ensureTables, expirePremium } from "../_lib/db";
import { verifySupabaseToken, signToken, isAdminEmail } from "../_lib/auth";

function setCors(res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método não permitido" });

  const { accessToken } = req.body ?? {};
  if (!accessToken || typeof accessToken !== "string" || accessToken.length > 8192) {
    return res.status(400).json({ error: "accessToken obrigatório" });
  }

  let authUser;
  try {
    authUser = await verifySupabaseToken(accessToken);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Falha na autenticação";
    console.error("[auth/sync] autenticação:", msg);
    return res.status(401).json({ error: msg });
  }

  try {
    await ensureTables();
    const db = getDb();

    let [user] = await db.select().from(usersTable).where(eq(usersTable.authUid, authUser.uid));
    // Conta criada na época do Firebase: reaproveita pelo email (já confirmado).
    if (!user) [user] = await db.select().from(usersTable).where(ilike(usersTable.email, authUser.email.replace(/[\\%_]/g, "\\$&")));

    if (!user) {
      const [created] = await db.insert(usersTable).values({
        authUid: authUser.uid,
        email: authUser.email,
        name: authUser.name,
      }).returning();
      user = created;
    } else {
      const [updated] = await db.update(usersTable)
        .set({ authUid: authUser.uid, email: authUser.email, name: authUser.name ?? user.name, updatedAt: new Date() })
        .where(eq(usersTable.id, user.id))
        .returning();
      user = updated;
    }
    user = await expirePremium(user);

    if (!user.isActive) {
      return res.status(403).json({ error: "Conta bloqueada. Entre em contato com o suporte." });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      isAdmin: isAdminEmail(user.email),
      isPremium: user.isPremium,
      freeGenerationsRemaining: user.freeGenerationsRemaining,
    });

    return res.status(200).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        isAdmin: isAdminEmail(user.email),
        isPremium: user.isPremium,
        freeGenerationsRemaining: user.freeGenerationsRemaining,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    console.error("[auth/sync] banco:", err instanceof Error ? err.message : err, (err as { cause?: unknown })?.cause ?? "");
    return res.status(500).json({ error: "Erro no banco de dados. Tente novamente em instantes." });
  }
}
