from typing import List, Optional
from pydantic import BaseModel, Field

class AlertItem(BaseModel):
    id: str
    patient_id: str
    patient_code: str
    prediction_id: Optional[str] = None
    severity: str
    risk_score: float
    message: str
    status: str
    created_at: Optional[str] = None
    resolved_at: Optional[str] = None

class AlertListResponse(BaseModel):
    total: int
    active_count: int
    acknowledged_count: int
    resolved_count: int
    alerts: List[AlertItem]

class AlertStatusUpdateResponse(BaseModel):
    id: str
    status: str
    message: str
    resolved_at: Optional[str] = None

class TestEmailAlertRequest(BaseModel):
    recipient_email: Optional[str] = "alex@sepsis.org"
    patient_id: Optional[str] = "P016609"
    risk_score: Optional[float] = 0.88
    patient_bed: Optional[str] = "ICU-Bed-04"

class TestEmailAlertResponse(BaseModel):
    success: bool
    recipient_email: str
    patient_id: str
    risk_score: float
    subject: str
    delivery_status: str
    timestamp: str
    message: str

class EmailDeliveryLogResponse(BaseModel):
    total_dispatched: int
    logs: List[dict]
