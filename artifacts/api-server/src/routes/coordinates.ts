import { Router } from "express";
import { db, coordinatesTable, dispatchLogTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { CreateCoordinateBody, DeleteCoordinateParams, DispatchTeamParams, DispatchTeamBody } from "@workspace/api-zod";

const router = Router();

function formatCoord(c: typeof coordinatesTable.$inferSelect) {
  return {
    id: c.id,
    latitude: c.latitude,
    longitude: c.longitude,
    priority: c.priority,
    streamLabel: c.streamLabel,
    dispatched: c.dispatched,
    dispatchedAt: c.dispatchedAt ? c.dispatchedAt.toISOString() : null,
    deployedTroops: c.deployedTroops,
    createdAt: c.createdAt.toISOString(),
  };
}

router.get("/coordinates", requireAuth, async (req, res): Promise<void> => {
  const coords = await db
    .select()
    .from(coordinatesTable)
    .orderBy(
      sql`CASE WHEN ${coordinatesTable.priority} = 'red' THEN 0 ELSE 1 END`,
      desc(coordinatesTable.createdAt)
    );
  res.json(coords.map(formatCoord));
});

router.post("/coordinates", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateCoordinateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [coord] = await db
    .insert(coordinatesTable)
    .values({
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      priority: parsed.data.priority,
      streamLabel: parsed.data.streamLabel ?? null,
    })
    .returning();

  const formatted = formatCoord(coord);

  // Emit WebSocket event to all connected clients
  const io = req.app.get("io");
  if (io) {
    io.emit("coordinate:new", formatted);
  }

  res.status(201).json(formatted);
});

router.delete("/coordinates/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteCoordinateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [deleted] = await db.delete(coordinatesTable).where(eq(coordinatesTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Coordinate not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/coordinates/:id/dispatch", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const parsedBody = DispatchTeamBody.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.message });
    return;
  }
  const { troops } = parsedBody.data;

  // Retrieve user and their totalTroops from the token
  const user = (req as typeof req & { user: { totalTroops: number } }).user;
  const totalTroops = user.totalTroops || 20;

  // Compute total currently deployed troops
  const allCoords = await db
    .select({ deployedTroops: coordinatesTable.deployedTroops })
    .from(coordinatesTable)
    .where(eq(coordinatesTable.dispatched, true));
  const totalDeployed = allCoords.reduce((sum, c) => sum + (c.deployedTroops || 0), 0);

  const [existingCoord] = await db
    .select()
    .from(coordinatesTable)
    .where(eq(coordinatesTable.id, id));

  if (!existingCoord) {
    res.status(404).json({ error: "Coordinate not found" });
    return;
  }

  const oldTroops = existingCoord.dispatched ? existingCoord.deployedTroops : 0;
  if (totalDeployed - oldTroops + troops > totalTroops) {
    res.status(400).json({ error: `Insufficient troops available. Attempting to deploy ${troops}, but only ${totalTroops - (totalDeployed - oldTroops)} available.` });
    return;
  }

  const [coord] = await db
    .update(coordinatesTable)
    .set({ dispatched: true, dispatchedAt: new Date(), deployedTroops: troops })
    .where(eq(coordinatesTable.id, id))
    .returning();

  await db.insert(dispatchLogTable).values({ coordinateId: id });

  const formatted = formatCoord(coord);
  const io = req.app.get("io");
  if (io) {
    io.emit("coordinate:dispatched", formatted);
  }

  res.json(formatted);
});

router.post("/coordinates/:id/recall", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [coord] = await db
    .update(coordinatesTable)
    .set({ dispatched: false, dispatchedAt: null, deployedTroops: 0 })
    .where(eq(coordinatesTable.id, id))
    .returning();

  if (!coord) {
    res.status(404).json({ error: "Coordinate not found" });
    return;
  }

  const formatted = formatCoord(coord);
  const io = req.app.get("io");
  if (io) {
    io.emit("coordinate:recalled", formatted);
  }

  res.json(formatted);
});

export default router;
