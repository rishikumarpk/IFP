import { Router } from "express";
import { db, coordinatesTable, streamsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

router.get("/dashboard/summary", requireAuth, async (_req, res): Promise<void> => {
  const [coordCounts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      red: sql<number>`count(*) filter (where ${coordinatesTable.priority} = 'red')::int`,
      yellow: sql<number>`count(*) filter (where ${coordinatesTable.priority} = 'yellow')::int`,
      dispatched: sql<number>`count(*) filter (where ${coordinatesTable.dispatched} = true)::int`,
    })
    .from(coordinatesTable);

  const [streamCounts] = await db
    .select({
      active: sql<number>`count(*) filter (where ${streamsTable.active} = true)::int`,
    })
    .from(streamsTable);

  res.json({
    totalCoordinates: coordCounts?.total ?? 0,
    redFlags: coordCounts?.red ?? 0,
    yellowFlags: coordCounts?.yellow ?? 0,
    dispatched: coordCounts?.dispatched ?? 0,
    activeStreams: streamCounts?.active ?? 0,
  });
});

export default router;
