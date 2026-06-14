import { Router } from "express";
import { db, streamsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { CreateStreamBody, DeleteStreamParams } from "@workspace/api-zod";

const router = Router();

function formatStream(s: typeof streamsTable.$inferSelect) {
  return {
    id: s.id,
    label: s.label,
    shareUrl: s.shareUrl,
    active: s.active,
    createdAt: s.createdAt.toISOString(),
  };
}

router.get("/streams", requireAuth, async (_req, res): Promise<void> => {
  const streams = await db.select().from(streamsTable).orderBy(desc(streamsTable.createdAt));
  res.json(streams.map(formatStream));
});

router.post("/streams", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateStreamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const domains = process.env.REPLIT_DOMAINS ?? "localhost:3000";
  const domain = domains.split(",")[0].trim();
  const protocol = domain.includes("localhost") ? "http" : "https";

  const [stream] = await db
    .insert(streamsTable)
    .values({
      label: parsed.data.label,
      shareUrl: null,
      active: true,
    })
    .returning();

  // Generate share URL after insert so we have the stream ID
  const shareUrl = `${protocol}://${domain}/monitor/${stream.id}`;
  const [updated] = await db
    .update(streamsTable)
    .set({ shareUrl })
    .where(eq(streamsTable.id, stream.id))
    .returning();

  res.status(201).json(formatStream(updated));
});

router.delete("/streams/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [deleted] = await db.delete(streamsTable).where(eq(streamsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Stream not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
