from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.schemas.patient import (
    PatientListResponse,
    PatientDetailResponse,
    PatientVitalsResponse,
    PatientLabsResponse,
    PatientRiskResponse,
    PatientMissingnessResponse
)
from backend.app.schemas.prediction import ExplanationResponse
from backend.app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["Patients"])

@router.get("", response_model=PatientListResponse)
def list_patients(
    skip: int = Query(0, ge=0, description="Offset for pagination"),
    limit: int = Query(20, ge=1, le=100, description="Page size limit"),
    risk_level: Optional[str] = Query(None, description="Filter by risk level: LOW, MEDIUM, HIGH"),
    search: Optional[str] = Query(None, description="Filter by patient code"),
    sort_by: str = Query("risk_desc", description="Sort order: risk_desc, risk_asc, stay_desc, stay_asc, code_asc"),
    db: Session = Depends(get_db)
):
    """
    Returns paginated ICU patient cohort with risk scores, stay duration, and active alert counters.
    """
    total, patients = PatientService.get_patients(
        db=db,
        skip=skip,
        limit=limit,
        risk_level=risk_level,
        search=search,
        sort_by=sort_by
    )
    page = (skip // limit) + 1
    return {
        "total": total,
        "page": page,
        "page_size": limit,
        "patients": patients
    }

@router.get("/{patient_id}", response_model=PatientDetailResponse)
def get_patient_details(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves full clinical profile for a specific patient, including demographics,
    stay hours, calibrated risk, and snapshot of most recently observed vitals/labs.
    """
    detail = PatientService.get_patient_detail(db, patient_id)
    if not detail:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with identifier '{patient_id}' was not found in the ICU database."
        )
    return detail

@router.get("/{patient_id}/vitals", response_model=PatientVitalsResponse)
def get_patient_vitals_trajectory(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves hourly vital signs trajectory across the ICU stay with explicit
    missingness / imputation indicators for each vital metric.
    """
    trajectory = PatientService.get_patient_vitals_trajectory(db, patient_id)
    if not trajectory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No vital trajectories found for patient '{patient_id}'."
        )
    return trajectory

@router.get("/{patient_id}/labs", response_model=PatientLabsResponse)
def get_patient_labs_trajectory(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves hourly laboratory trajectories with explicit missingness / measurement masks.
    """
    trajectory = PatientService.get_patient_labs_trajectory(db, patient_id)
    if not trajectory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No laboratory trajectories found for patient '{patient_id}'."
        )
    return trajectory

@router.get("/{patient_id}/risk", response_model=PatientRiskResponse)
def get_patient_risk_timeline(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves longitudinal sepsis risk probabilities across all elapsed ICU hours.
    """
    risk_info = PatientService.get_patient_risk_history(db, patient_id)
    if not risk_info:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No risk history found for patient '{patient_id}'."
        )
    return risk_info

@router.get("/{patient_id}/risk-history", response_model=PatientRiskResponse, include_in_schema=False)
def get_patient_risk_timeline_alias(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """Alias for /risk endpoint."""
    return get_patient_risk_timeline(patient_id, db)

@router.get("/{patient_id}/missingness", response_model=PatientMissingnessResponse)
def get_patient_missingness_diagnostics(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Calculates patient-specific measurement rates, overall completeness, and
    granular missingness across all 40 PhysioNet clinical variables.
    """
    diagnostics = PatientService.get_patient_missingness(db, patient_id)
    if not diagnostics:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No observation data found to compute missingness for patient '{patient_id}'."
        )
    return diagnostics

@router.get("/{patient_id}/explanation", response_model=ExplanationResponse)
def get_patient_feature_attributions(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves or calculates Path-Integrated Gradients explainability attributions,
    decoupling physical measurement contributions from informative missingness.
    """
    explanation = PatientService.get_patient_explanation(db, patient_id)
    if not explanation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Could not compute or find feature explanations for patient '{patient_id}'."
        )
    return explanation
