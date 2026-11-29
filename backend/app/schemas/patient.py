from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class PatientSummary(BaseModel):
    id: str
    patient_code: str
    age: float
    gender: int
    unit1: Optional[float] = None
    unit2: Optional[float] = None
    hosp_adm_time: float
    icu_stay_hours: int
    current_risk: float
    calibrated_risk: float
    risk_level: str
    active_alerts_count: int = 0
    created_at: Optional[str] = None

class PatientListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    patients: List[PatientSummary]

class VitalPoint(BaseModel):
    hour: int
    HR: Optional[float] = None
    O2Sat: Optional[float] = None
    Temp: Optional[float] = None
    SBP: Optional[float] = None
    MAP: Optional[float] = None
    DBP: Optional[float] = None
    Resp: Optional[float] = None
    is_observed: Dict[str, bool] = Field(default_factory=dict)

class PatientVitalsResponse(BaseModel):
    patient_id: str
    patient_code: str
    total_hours: int
    trajectory: List[VitalPoint]

class LabPoint(BaseModel):
    hour: int
    Lactate: Optional[float] = None
    WBC: Optional[float] = None
    Platelets: Optional[float] = None
    Creatinine: Optional[float] = None
    BUN: Optional[float] = None
    Glucose: Optional[float] = None
    pH: Optional[float] = None
    PaCO2: Optional[float] = None
    BaseExcess: Optional[float] = None
    is_observed: Dict[str, bool] = Field(default_factory=dict)

class PatientLabsResponse(BaseModel):
    patient_id: str
    patient_code: str
    total_hours: int
    trajectory: List[LabPoint]

class RiskHistoryItem(BaseModel):
    hour: int
    risk_score: float
    raw_probability: float
    risk_level: str
    timestamp: str

class PatientRiskResponse(BaseModel):
    patient_id: str
    patient_code: str
    current_risk: float
    calibrated_risk: float
    risk_level: str
    history: List[RiskHistoryItem]

class FeatureMissingnessItem(BaseModel):
    feature: str
    category: str  # 'vital', 'lab', 'demographic'
    observed_count: int
    missing_count: int
    observed_pct: float
    missing_pct: float

class PatientMissingnessResponse(BaseModel):
    patient_id: str
    patient_code: str
    total_hours: int
    overall_completeness_pct: float
    overall_missingness_pct: float
    vitals_missingness_pct: float
    labs_missingness_pct: float
    features: List[FeatureMissingnessItem]

class PatientDetailResponse(BaseModel):
    id: str
    patient_code: str
    age: float
    gender: int
    unit1: Optional[float] = None
    unit2: Optional[float] = None
    hosp_adm_time: float
    icu_stay_hours: int
    current_risk: float
    calibrated_risk: float
    risk_level: str
    active_alerts_count: int
    latest_vitals: Dict[str, Optional[float]]
    latest_labs: Dict[str, Optional[float]]
    created_at: Optional[str] = None
