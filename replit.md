# ThermalEye

AI-powered Search & Rescue Human Detection Dashboard — real-time system for detecting trapped humans via live video streams and managing flagged GPS coordinates for rescue dispatch teams.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/thermaleye run dev` — run the React frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Optional env: `FLASK_SERVICE_URL` — Flask detection service URL (default: http://localhost:5001)
- Optional env: `JWT_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Wouter + TanStack Query + shadcn/ui
- API: Express 5 + Socket.io (WebRTC signaling)
- DB: PostgreSQL + Drizzle ORM
- Auth: JWT stored in httpOnly cookies (bcryptjs)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- ML: Python Flask + YOLOv8n (separate service, `flask-service/app.py`)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — DB schema: users, streams, coordinates, dispatch_log
- `artifacts/api-server/src/routes/` — Express route handlers (auth, coordinates, streams, dashboard, detect)
- `artifacts/api-server/src/lib/auth.ts` — JWT helpers + requireAuth middleware
- `artifacts/thermaleye/src/` — React frontend
- `artifacts/thermaleye/src/context/AuthContext.tsx` — Auth context + ProtectedRoute
- `artifacts/thermaleye/src/pages/` — Landing, Login, Dashboard, Monitor
- `flask-service/app.py` — YOLOv8n detection microservice (install separately)

## Architecture decisions

- Auth uses JWT in httpOnly cookies (not localStorage) for XSS protection. Cookie is set/cleared by `/api/auth/login` and `/api/auth/logout`.
- WebRTC signaling goes through Socket.io at `/api/socket.io` — stream rooms named `stream:{id}`. The proxy routes `/api/socket.io` to the API server.
- Flask detection service is optional — if unavailable, `/api/detect` returns `{ detections: [] }` gracefully (no crash).
- Dashboard polls at 3s intervals via refetchInterval instead of WebSocket subscription (simpler, sufficient for this use case).
- The Flask service must be started separately: `cd flask-service && pip install -r requirements.txt && python app.py`

## Product

- Landing page with dramatic dark tactical design
- JWT login (`user@admin.com` / `admin123`)
- Dashboard: live stream tiles (left) + flagged GPS coordinates (right)
- Monitor page: live camera feed + 500ms YOLO person detection overlay + coordinate flagging
- Red/Yellow priority flagging with confirmation modal
- Dispatch team logging per coordinate
- Add Stream button generates shareable monitoring URLs

## Gotchas

- Flask service (port 5001) must be started manually — it requires `pip install ultralytics opencv-python pillow`
- To swap to custom thermal model weights: change `YOLO("yolov8n.pt")` to `YOLO("thermal_model.pt")` in `flask-service/app.py` (one line change)
- The `/api/socket.io` path must be in the API server artifact.toml `paths` array for WebSocket to work through the proxy

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
