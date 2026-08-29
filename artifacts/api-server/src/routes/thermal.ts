import { Router } from "express";
import { requireAuth } from "../lib/auth";
import { logger } from "../lib/logger";

const router = Router();

const PI_STREAM_URL = process.env.PI_STREAM_URL ?? "http://raspberrypi.local:5000";

router.get("/thermal/stream", requireAuth, async (req, res): Promise<void> => {
  try {
    const upstream = await fetch(`${PI_STREAM_URL}/video_feed`);
    if (!upstream.ok || !upstream.body) {
      res.status(502).json({ error: "Thermal feed unavailable" });
      return;
    }

    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") ?? "multipart/x-mixed-replace; boundary=frame",
    );

    const reader = upstream.body.getReader();
    req.on("close", () => {
      reader.cancel().catch(() => {});
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
    res.end();
  } catch (err) {
    logger.warn({ err }, "Thermal stream (Pi) unreachable");
    if (!res.headersSent) {
      res.status(502).json({ error: "Thermal feed unavailable" });
    } else {
      res.end();
    }
  }
});

router.get("/thermal/gps", requireAuth, async (_req, res): Promise<void> => {
  try {
    const upstream = await fetch(`${PI_STREAM_URL}/gps`);
    if (!upstream.ok) {
      res.status(502).json({ error: "GPS data unavailable" });
      return;
    }
    const data = await upstream.json();
    res.json(data);
  } catch (err) {
    logger.warn({ err }, "GPS endpoint (Pi) unreachable");
    res.json({
      latitude: null,
      longitude: null,
      altitude: null,
      satellites: 0,
      status: "Pi unreachable",
    });
  }
});

router.get("/thermal/data", requireAuth, async (_req, res): Promise<void> => {
  try {
    const upstream = await fetch(`${PI_STREAM_URL}/thermal_data`);
    if (!upstream.ok) {
      res.status(502).json({ pixels: null, error: "Thermal data unavailable" });
      return;
    }
    const data = await upstream.json();
    res.json(data);
  } catch (err) {
    logger.warn({ err }, "Thermal data endpoint (Pi) unreachable");
    res.status(502).json({ pixels: null, error: "Pi unreachable" });
  }
});

export default router;
