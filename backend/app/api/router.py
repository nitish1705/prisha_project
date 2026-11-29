from fastapi import APIRouter
from backend.app.core.config import settings
from backend.app.api.predictions import router as predictions_router
from backend.app.api.patients import router as patients_router
from backend.app.api.alerts import router as alerts_router
from backend.app.api.analytics import router as analytics_router
from backend.app.api.auth import router as auth_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(predictions_router)
api_router.include_router(patients_router)
api_router.include_router(alerts_router)
api_router.include_router(analytics_router)

@api_router.get("/info", tags=["Metadata"])
def get_system_info():
    """Returns platform metadata, clinical variable count, and research specifications."""
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "dataset": "PhysioNet / CinC Challenge 2019: Early Prediction of Sepsis from Clinical Data",
        "dataset_path": settings.DATASET_PATH,
        "model_architecture": "Hybrid LSTM-GRU with Explicit Missingness-Aware Masking",
        "input_features": {
            "vital_signs_count": 8,
            "laboratory_variables_count": 26,
            "demographics_count": 6,
            "total_clinical_variables": 40,
            "missingness_indicators_count": 40,
            "total_model_input_dimension": 80
        },
        "default_temporal_window_hours": 12,
        "regulatory_disclaimer": "Academic research prototype for early sepsis risk prediction. Not a medical diagnostic device."
    }
