import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signToken, requireAuth, AuthPayload } from "../lib/auth";
import { LoginBody } from "@workspace/api-zod";

const router = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, password, totalTroops } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));

  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = signToken({ id: user.id, email: user.email, role: user.role, totalTroops });

  res.cookie("auth_token", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.json({ id: user.id, email: user.email, role: user.role, totalTroops });
});

router.post("/auth/logout", (_req, res): void => {
  res.clearCookie("auth_token", { httpOnly: true, secure: true, sameSite: "none" });
  res.json({ message: "Logged out" });
});

router.get("/auth/me", requireAuth, (req, res): void => {
  const user = (req as typeof req & { user: AuthPayload }).user;
  res.json({ id: user.id, email: user.email, role: user.role, totalTroops: user.totalTroops });
});

export default router;
