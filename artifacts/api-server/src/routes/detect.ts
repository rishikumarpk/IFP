import { Router } from "express";
import { requireAuth } from "../lib/auth";
import { logger } from "../lib/logger";

const router = Router();

const FLASK_URL = process.env.FLASK_SERVICE_URL ?? "http://localhost:5001";

router.post("/detect", requireAuth, async (req, res): Promise<void> => {
  try {
    const response = await fetch(`${FLASK_URL}/api/detect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    if (!response.ok) {
      res.status(response.status).json({ error: "Detection service error", detections: [] });
      return;
    }

    const data = await response.json() as { detections: unknown[] };
    res.json(data);
  } catch (err) {
    // Flask not running — return empty detections gracefully
    req.log.warn({ err }, "Flask detection service unavailable");
    res.json({ detections: [] });
  }
});

export default router;
