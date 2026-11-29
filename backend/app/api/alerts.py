from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.schemas.alert import (
    AlertListResponse,
    AlertStatusUpdateResponse,
    TestEmailAlertRequest,
    TestEmailAlertResponse,
    EmailDeliveryLogResponse
)
from backend.app.services.patient_service import PatientService
from backend.app.services.email_service import email_service

router = APIRouter(prefix="/alerts", tags=["Alerts"])

@router.get("", response_model=AlertListResponse)
def list_alerts(
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status: ACTIVE, ACKNOWLEDGED, RESOLVED"),
    severity: Optional[str] = Query(None, description="Filter by severity: HIGH, MEDIUM, LOW"),
    patient_id: Optional[str] = Query(None, description="Filter by patient ID or code"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """
    Lists clinical early-warning sepsis alerts across the ICU census with status and severity filters.
    """
    return PatientService.get_alerts(
        db=db,
        status=status_filter,
        severity=severity,
        patient_id=patient_id,
        skip=skip,
        limit=limit
    )

@router.post("/{alert_id}/acknowledge", response_model=AlertStatusUpdateResponse)
def acknowledge_alert(
    alert_id: str,
    db: Session = Depends(get_db)
):
    """
    Acknowledge an active clinical alert by clinician or bedside team.
    """
    alert = PatientService.acknowledge_alert(db, alert_id)
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert with identifier '{alert_id}' was not found."
        )
    return {
        "id": alert.id,
        "status": alert.status,
        "message": f"Alert '{alert.id}' has been acknowledged.",
        "resolved_at": alert.resolved_at.isoformat() if alert.resolved_at else None
    }

@router.post("/{alert_id}/resolve", response_model=AlertStatusUpdateResponse)
def resolve_alert(
    alert_id: str,
    db: Session = Depends(get_db)
):
    """
    Resolve a clinical alert once clinical stabilization or clinical intervention is verified.
    """
    alert = PatientService.resolve_alert(db, alert_id)
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert with identifier '{alert_id}' was not found."
        )
    return {
        "id": alert.id,
        "status": alert.status,
        "message": f"Alert '{alert.id}' has been marked as resolved.",
        "resolved_at": alert.resolved_at.isoformat() if alert.resolved_at else None
    }

@router.post("/send-test-email", response_model=TestEmailAlertResponse)
def send_test_email_alert(payload: TestEmailAlertRequest):
    """
    Triggers an immediate test clinical alert email to verify the notification pipeline.
    """
    res = email_service.send_high_risk_sepsis_email(
        patient_id=payload.patient_id or "P016609",
        risk_score=payload.risk_score or 0.88,
        risk_level="HIGH",
        recipient_email=payload.recipient_email,
        patient_bed=payload.patient_bed or "ICU-Bed-04"
    )
    return res

@router.get("/email-logs", response_model=EmailDeliveryLogResponse)
def get_email_alert_logs(limit: int = Query(50, ge=1, le=100)):
    """
    Returns audit delivery logs of all triggered sepsis email alerts.
    """
    logs = email_service.get_delivery_logs(limit=limit)
    return {
        "total_dispatched": len(logs),
        "logs": logs
    }
