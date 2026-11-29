from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class ObservationItem(BaseModel):
    """Single hour clinical observation record."""
    hour: int = Field(..., description="Hour of ICU stay (ICULOS)")
    HR: Optional[float] = None
    O2Sat: Optional[float] = None
    Temp: Optional[float] = None
    SBP: Optional[float] = None
    MAP: Optional[float] = None
    DBP: Optional[float] = None
    Resp: Optional[float] = None
    Lactate: Optional[float] = None
    WBC: Optional[float] = None
    Platelets: Optional[float] = None
    Creatinine: Optional[float] = None
    BUN: Optional[float] = None
    Glucose: Optional[float] = None
    pH: Optional[float] = None
    PaCO2: Optional[float] = None
    BaseExcess: Optional[float] = None
    FiO2: Optional[float] = None
    Age: Optional[float] = 65.0
    Gender: Optional[int] = 1

    model_config = {"extra": "allow"}

class PredictionRequest(BaseModel):
    """Sequence of hourly observations for a patient."""
    patient_id: str = "P_LIVE_001"
    observations: List[ObservationItem] = Field(..., min_length=1)

class PredictionResponse(BaseModel):
    patient_id: str
    risk_score: float = Field(..., description="Primary calibrated sepsis risk probability (0.0 to 1.0)")
    risk_level: str = Field(..., description="LOW, MEDIUM, or HIGH")
    raw_probability: float = Field(..., description="Uncalibrated model output")
    calibrated_probability: float = Field(..., description="Post-hoc temperature-calibrated output")
    model_version: str = "hybrid-lstm-gru-missingness-v1"
    window_hours_evaluated: int
    timestamp: str
    email_alert_triggered: Optional[bool] = False
    email_recipient: Optional[str] = None
    regulatory_disclaimer: str = "Academic research prototype. Not for medical diagnosis."

class ExplanationFeature(BaseModel):
    name: str
    contribution: float
    direction: str # 'positive' or 'negative'
    observed_value: Optional[float] = None
    unit: str
    value_contribution: float
    missingness_contribution: float

class ExplanationResponse(BaseModel):
    patient_id: str
    risk_score: float
    risk_level: str
    top_features: List[ExplanationFeature]
    summary: str
    timestamp: str
    disclaimer: str
