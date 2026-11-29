from fastapi import APIRouter, HTTPException, status
from backend.app.schemas.prediction import (
    PredictionRequest,
    PredictionResponse,
    ExplanationResponse
)
from backend.app.services.prediction_service import prediction_service
from backend.app.services.email_service import email_service

router = APIRouter(prefix="/predictions", tags=["Predictions & Inference"])

@router.post("/score", response_model=PredictionResponse)
def score_patient_sequence(request: PredictionRequest):
    """
    Computes real-time Sepsis risk estimate for a sequential ICU observation sequence.
    Applies missingness-aware mask generation, hybrid LSTM-GRU forward pass, and post-hoc temperature scaling.
    Triggers an automated clinical alert email to registered staff if predicted risk is HIGH.
    """
    try:
        obs_dicts = [obs.model_dump() for obs in request.observations]
        result = prediction_service.predict(obs_dicts, patient_id=request.patient_id)

        # Trigger Automated Clinical Email Alert if Risk is HIGH (>= 0.70)
        if result.get("risk_level") == "HIGH" or result.get("risk_score", 0.0) >= 0.70:
            try:
                email_res = email_service.send_high_risk_sepsis_email(
                    patient_id=request.patient_id,
                    risk_score=result["risk_score"],
                    risk_level=result["risk_level"],
                    observations=obs_dicts
                )
                result["email_alert_triggered"] = True
                result["email_recipient"] = email_res.get("recipient_email")
            except Exception:
                result["email_alert_triggered"] = False
        else:
            result["email_alert_triggered"] = False

        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference error during risk prediction: {str(e)}"
        )

@router.post("/explain", response_model=ExplanationResponse)
def explain_patient_prediction(request: PredictionRequest):
    """
    Decomposes the model prediction into top contributing physiological factors and missingness indicators
    using Path-Integrated Gradients.
    """
    try:
        obs_dicts = [obs.model_dump() for obs in request.observations]
        result = prediction_service.explain(obs_dicts, patient_id=request.patient_id, top_n=5)
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Explanation generation failed: {str(e)}"
        )

@router.get("/model-info")
def get_active_model_info():
    """
    Returns deployment metadata for the loaded PyTorch checkpoint and calibrator.
    """
    is_ready = prediction_service.is_ready
    temp = prediction_service.calibrator.temperature if (prediction_service.calibrator and prediction_service.calibrator.is_fitted) else None
    
    return {
        "status": "ready" if is_ready else "initializing",
        "model_architecture": "Missingness-Aware Hybrid LSTM-GRU",
        "input_dimension": 80,
        "temporal_window_size_hours": 12,
        "calibration_method": "Temperature Scaling",
        "optimal_temperature_T": round(temp, 4) if temp else None,
        "device": str(prediction_service.device),
        "preprocessor_features_count": len(prediction_service.preprocessor.feature_columns) if prediction_service.preprocessor else 40
    }
