# Run the Sepsis Application

This guide covers the complete local setup and startup flow for the full application stack:

- Backend API: FastAPI + SQLAlchemy
- Frontend UI: React + Vite + TypeScript
- ML artifacts: pretrained model and calibration files
- Demo accounts for login

## 1. Prerequisites

Make sure the following are installed:

- Python 3.12+
- Node.js 18+
- npm
- Git

On macOS, you can verify:

```bash
python3 --version
node --version
npm --version
```

## 2. Clone and enter the project

```bash
cd /path/to/sepsis
```

## 3. Create a Python environment

From the project root:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

## 4. Install Python dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

This installs the backend and ML requirements from the repo root.

## 5. Install frontend dependencies

```bash
cd frontend
npm install
cd ..
```

## 6. Configure environment variables

The repo includes `.env.example`. Copy it to `.env` if you want to override defaults:

```bash
cp .env.example .env
```

The default settings already work for local development and the app falls back to SQLite if Postgres is not running.

Key local defaults:

```dotenv
ENVIRONMENT=development
DEBUG=True
APP_PORT=8000
APP_HOST=0.0.0.0
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/sepsis_db
# fallback is automatic in code to sqlite:///./sepsis_local.db
VITE_API_BASE_URL=http://localhost:8000/api
```

If you want to avoid a Postgres dependency, leave the default values as-is. The backend auto-detects the connection and falls back to SQLite.

## 7. Start the backend API

From the project root:

```bash
source .venv/bin/activate
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

The backend should start successfully and expose:

- API root: http://localhost:8000/
- Swagger UI: http://localhost:8000/docs
- Redoc: http://localhost:8000/redoc
- Health check: http://localhost:8000/health

### Backend note

The project seeds default users and demo patient data automatically when the app starts.

## 8. Start the frontend

Open a second terminal and run:

```bash
cd /path/to/sepsis/frontend
npm run dev
```

This runs Vite on the default frontend port:

- App UI: http://localhost:5173

## 9. Open the app in the browser

Visit:

```text
http://localhost:5173
```

## 10. Default demo login accounts

The app seeds demo users automatically.

| Role | Email | Password |
| --- | --- | --- |
| ICU Clinician | clinician@sepsis.org | Clinician123! |
| AI Researcher | researcher@sepsis.org | Research123! |
| System Admin | admin@sepsis.org | Admin123! |

## 11. Verify the system is working

### Check backend health

```bash
curl http://localhost:8000/health
```

Expected response includes:

```json
{
  "status": "healthy",
  "environment": "development",
  "uptime": "active"
}
```

### Check frontend build

Optional but useful:

```bash
cd frontend
npm run build
```

If the build succeeds, the frontend is configured correctly.

### Run tests

From the project root:

```bash
source .venv/bin/activate
pytest -v
```

## 12. Stopping the app

Stop both processes with Ctrl+C in each terminal.

## 13. Troubleshooting

### Port 8000 already in use

Change the backend port in `.env` or start with:

```bash
uvicorn backend.app.main:app --host 0.0.0.0 --port 8001 --reload
```

Then update `VITE_API_BASE_URL` in `.env` to match the API port.

### Frontend cannot connect to the backend

Check that the backend is running and that `VITE_API_BASE_URL` is set correctly:

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api
```

### PostgreSQL not installed

This app is designed to fall back to SQLite automatically. If you still want to use Postgres, run a local PostgreSQL instance and set `DATABASE_URL` accordingly.

### Missing package errors

Reinstall dependencies:

```bash
pip install -r requirements.txt
cd frontend && npm install
```

## 14. Full local run summary

Use this sequence for a complete startup:

```bash
cd /path/to/sepsis
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
cd frontend
npm install
cd ..
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

Then, in a second terminal:

```bash
cd /path/to/sepsis/frontend
npm run dev
```

Open: http://localhost:5173

## 15. Production-style frontend check

If you want to verify the frontend production bundle:

```bash
cd frontend
npm run build
```

Then preview it locally:

```bash
npm run preview -- --host 0.0.0.0
```

## 16. Notes

- The application is intended as an academic research prototype and clinical decision-support system.
- It is not a certified medical device.
- All data is local and no external API calls are required for standard local development.
