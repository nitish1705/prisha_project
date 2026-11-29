import os
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from backend.app.core.config import settings
from backend.app.api.router import api_router

ARTIFACTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../artifacts"))

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize database schema & log configuration
    from backend.app.core.database import init_db, SessionLocal
    init_db()
    try:
        from backend.app.services.patient_service import PatientService
        from backend.app.services.auth_service import AuthService
        with SessionLocal() as db:
            AuthService.seed_default_users(db)
            PatientService.seed_initial_patients(db, count=15)
    except Exception as e:
        print(f"Warning: Automatic seeding skipped: {e}")
    print(f"Starting {settings.PROJECT_NAME} v{settings.VERSION} [{settings.ENVIRONMENT}]")
    print(f"CORS origins allowed: {settings.cors_origins_list}")
    yield
    # Shutdown
    print(f"Shutting down {settings.PROJECT_NAME}")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "Research REST API for Explainable and Missingness-Aware Hybrid LSTM-GRU "
        "Early Sepsis Risk Prediction using ICU Time-Series Data (PhysioNet 2019)."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

if os.path.isdir(ARTIFACTS_DIR):
    app.mount("/artifacts", StaticFiles(directory=ARTIFACTS_DIR), name="artifacts")

# CORS configuration for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Performance & diagnostic timing middleware
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = f"{process_time:.4f}s"
    return response

# Safe global exception handler (Rule 47: safe error messages without leaking internal stack traces)
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if settings.DEBUG:
        error_detail = str(exc)
    else:
        error_detail = "An internal clinical processing error occurred. Please contact the administrator."
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": "InternalServerError",
            "message": error_detail,
            "path": request.url.path,
        },
    )

# Root endpoint
@app.get("/", tags=["Health"])
def root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "documentation": "/docs",
        "disclaimer": "Academic research prototype. Not for primary clinical diagnosis."
    }

# Health check endpoint
@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT,
        "uptime": "active",
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }

# Mount modular API router
app.include_router(api_router, prefix=settings.API_V1_STR)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host=settings.APP_HOST, port=settings.APP_PORT, reload=settings.DEBUG)
