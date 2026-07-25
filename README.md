# ThermalEye

AI-powered Search & Rescue Human Detection Dashboard — real-time system for detecting trapped humans via live video streams and managing flagged GPS coordinates for rescue dispatch teams.

---

## Technical Stack

* **Monorepo**: pnpm workspaces
* **Frontend**: React + Vite + Wouter + TanStack Query + Tailwind CSS
* **API**: Express 5 + Socket.io (WebRTC signaling)
* **Database**: PostgreSQL + Drizzle ORM
* **YOLO Microservice**: Python Flask + YOLOv8n (YOLO Person Detection)

---

## Setup Requirements

Before running the application, make sure you have installed:
1. **Node.js** (v20 or higher)
2. **pnpm** (v9 or higher, or install via `npm i -g pnpm`)
3. **Docker / Docker Desktop** (to run the PostgreSQL database)
4. **Python** (v3.9 or higher, for the YOLO microservice)

---

## Installation & Setup

Follow these steps in your terminal to set up the project locally:

### 1. Configure the Environment Variables
Copy the `.env.example` file to `.env`:
* **macOS / Linux**:
  ```bash
  cp .env.example .env
  ```
* **Windows (Command Prompt)**:
  ```cmd
  copy .env.example .env
  ```
* **Windows (PowerShell)**:
  ```powershell
  Copy-Item .env.example .env
  ```

*Note: The default `.env` is pre-configured to point to your Docker PostgreSQL instance on port `5433` and runs the backend server on port `5050` (to avoid conflicting with the macOS AirPlay Receiver port `5000` or local PostgreSQL port `5432`).*

### 2. Start the Database
Ensure Docker Desktop is open and run:
```bash
docker compose up -d
```

If Docker reports `docker-credential-desktop: executable file not found`, pull and start the public PostgreSQL image with an isolated temporary Docker configuration:
```bash
DOCKER_CONFIG="$(mktemp -d)" docker pull postgres:16-alpine
docker compose up -d
```

### 3. Install Workspace Dependencies
Installs dependencies for both library packages and application artifacts:
```bash
pnpm install
```

### 4. Push Database Schema
Pushes Drizzle schemas to the PostgreSQL container database:
```bash
pnpm --filter @workspace/db run push
```

### 5. Seed the Database
Create the default email/password admin plus every Google admin in `ADMIN_EMAILS`:
```bash
npx tsx scripts/seed.ts
```

### 6. Set up the YOLO Python Microservice
Create a Python virtual environment and install the ML dependencies:
* **macOS / Linux**:
  ```bash
  python3 -m venv flask-service/.venv
  source flask-service/.venv/bin/activate
  pip install -r flask-service/requirements.txt
  ```
* **Windows**:
  ```powershell
  python -m venv flask-service/.venv
  flask-service\.venv\Scripts\Activate.ps1
  pip install -r flask-service/requirements.txt
  ```

---

## Running the Application

You need to run the following three services concurrently. You can start them in separate terminals or run them in the background:

### 1. Run the Express API Server (Backend)
Starts on port `5050` by default.
```bash
node --env-file=.env artifacts/api-server/dist/index.mjs
```

### 2. Run the React Frontend Dashboard (Frontend)
Starts on port `3000` by default (accessible at `http://localhost:3000/`).
```bash
pnpm --filter @workspace/thermaleye dev
```

### 3. Run the Flask YOLO Service (ML Detections)
Starts on port `5001` by default.
* **macOS / Linux**:
  ```bash
  flask-service/.venv/bin/python flask-service/app.py
  ```
* **Windows**:
  ```powershell
  flask-service\.venv\Scripts\python.exe flask-service\app.py
  ```

---

## Login Credentials

Use the following default credentials created by the seed script to log into the Mission Control dashboard:

* **Username/Email**: `user@admin.com`
* **Password**: `admin123`

---

## Firebase Authentication (Google Sign-In)

The login page supports Google Sign-In via Firebase (project: **ifp-thermaleye**).

> **Admin-only:** A Google account must have a Firebase ID token verified by the backend, a verified Google email, and a matching `usersTable` record whose `role` is `admin`. Unknown and non-admin accounts are rejected.

Before using Google Sign-In, enable it in Firebase Console: **Authentication → Sign-in method → Google → Enable → Save**. For local development, also add `localhost` under **Authentication → Settings → Authorized domains**. The sign-in button always opens the Google account chooser.

### How to grant a new admin Google access

Set the comma-separated `ADMIN_EMAILS` value in `.env`, then seed the database:

```bash
ADMIN_EMAILS=operator1@gmail.com,operator2@gmail.com
npx tsx scripts/seed.ts
```

Alternatively, add the operator's Gmail address directly to the database:

**Option A — Edit the seed script** (`scripts/seed.ts`) and add an entry with `passwordHash: null, provider: "google"`, then re-run:
```bash
npx tsx scripts/seed.ts
```

**Option B — Direct DB insert** (using `drizzle-kit studio` or `psql`):
```sql
INSERT INTO users (email, password_hash, role, provider)
VALUES ('operator@gmail.com', NULL, 'admin', 'google')
ON CONFLICT DO NOTHING;
```

### Firebase project setup (already done)
The Firebase Web SDK config for `ifp-thermaleye` is baked into the frontend — no additional env vars needed on the client side.

The backend verifies every token with Firebase Admin. Add the service-account values from Firebase Console → Project Settings → Service accounts → **Generate new private key** to `.env` (the client-side Firebase config is not sufficient):
```bash
FIREBASE_PROJECT_ID=ifp-thermaleye
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxx@ifp-thermaleye.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```
Generate it from Firebase Console → Project Settings → Service accounts → **Generate new private key**.

All three `FIREBASE_*` values are required. The API intentionally rejects Google sign-in if any is absent.

### Push the updated schema
```bash
pnpm --filter @workspace/db run push-force
```

---
