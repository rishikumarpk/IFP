import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signToken, requireAuth, AuthPayload } from "../lib/auth";
import { LoginBody, FirebaseLoginBody } from "@workspace/api-zod";
import { verifyFirebaseToken } from "../lib/firebase";

const router = Router();
const ADMIN_ROLE = "admin";

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, password, totalTroops } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));

  if (!user || !user.passwordHash || user.role !== ADMIN_ROLE) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = signToken({ id: user.id, email: user.email, role: user.role, totalTroops });

  const isProd = process.env.NODE_ENV === "production";
  res.cookie("auth_token", token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.json({ id: user.id, email: user.email, role: user.role, totalTroops });
});

router.post("/auth/firebase", async (req, res): Promise<void> => {
  const parsed = FirebaseLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { idToken } = parsed.data;
  const decoded = await verifyFirebaseToken(idToken);

  if (!decoded || !decoded.email) {
    res.status(401).json({ error: "Invalid or unverified Firebase ID token" });
    return;
  }

  // Only pre-registered admin accounts may use Google Sign-In.
  // Firebase token verification happens before this lookup.
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, decoded.email));

  if (!user || user.role !== ADMIN_ROLE) {
    res.status(403).json({
      error:
        "Access denied. Your Google account is not registered as an admin. Contact the system administrator.",
    });
    return;
  }

  // Google sign-in has no troop-count input, so start with the app default.
  const totalTroops = 20;
  const token = signToken({ id: user.id, email: user.email, role: user.role, totalTroops });

  const isProd = process.env.NODE_ENV === "production";
  res.cookie("auth_token", token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.json({ id: user.id, email: user.email, role: user.role, totalTroops });
});

router.post("/auth/logout", (_req, res): void => {
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie("auth_token", { httpOnly: true, secure: isProd, sameSite: isProd ? "none" : "lax" });
  res.json({ message: "Logged out" });
});

router.get("/auth/me", requireAuth, (req, res): void => {
  const user = (req as typeof req & { user: AuthPayload }).user;
  res.json({ id: user.id, email: user.email, role: user.role, totalTroops: user.totalTroops });
});

export default router;
