from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field

class DashboardSummaryResponse(BaseModel):
    total_patients: int
    icu_census: int
    high_risk_patients: int
    medium_risk_patients: int
    low_risk_patients: int
    active_alerts_total: int
    active_high_severity_alerts: int
    average_calibrated_risk: float
    last_updated: str
    disclaimer: str = "Academic research prototype. Not for primary clinical diagnosis."

class DatasetAnalyticsResponse(BaseModel):
    cohort_overview: Dict[str, Any]
    training_statistics: Dict[str, Any] = Field(default_factory=dict)
    class_imbalance: Dict[str, Any]
    demographics: Dict[str, Any]
    sepsis_onset_dynamics: Dict[str, Any]
    missingness_summary: Dict[str, Any]
    category_average_missingness: Dict[str, Any]
    ranked_features: List[Dict[str, Any]]

class ModelPerformanceResponse(BaseModel):
    ablation_comparison: Dict[str, Any]
    best_model_name: str
    calibration_temperature: float
    regulatory_disclaimer: str = "Academic research prototype for early sepsis risk prediction. Not a medical diagnostic device."
