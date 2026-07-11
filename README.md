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
Create the default admin user credentials in your database:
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
