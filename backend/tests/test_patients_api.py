import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.core.database import SessionLocal, init_db
from backend.app.services.patient_service import PatientService

client = TestClient(app)

@pytest.fixture(scope="module", autouse=True)
def ensure_database_seeded():
    """Ensures test database is initialized and has patient cohort seeded."""
    init_db()
    with SessionLocal() as db:
        PatientService.seed_initial_patients(db, count=10)

def test_list_patients_endpoint():
    response = client.get("/api/patients")
    assert response.status_code == 200
    data = response.json()
    assert "total" in data
    assert data["total"] > 0
    assert "patients" in data
    assert len(data["patients"]) > 0

    first = data["patients"][0]
    assert "id" in first
    assert "patient_code" in first
    assert "age" in first
    assert "gender" in first
    assert "calibrated_risk" in first
    assert 0.0 <= first["calibrated_risk"] <= 1.0
    assert first["risk_level"] in ("LOW", "MEDIUM", "HIGH")
    assert "active_alerts_count" in first

def test_patient_pagination_and_sorting():
    # Test pagination
    response = client.get("/api/patients?limit=3&skip=0")
    assert response.status_code == 200
    data = response.json()
    assert len(data["patients"]) <= 3
    assert data["page"] == 1
    assert data["page_size"] == 3

    # Test sorting by risk descending
    response = client.get("/api/patients?sort_by=risk_desc")
    assert response.status_code == 200
    pts = response.json()["patients"]
    if len(pts) >= 2:
        for i in range(len(pts) - 1):
            assert pts[i]["calibrated_risk"] >= pts[i + 1]["calibrated_risk"]

def test_patient_detail_endpoint():
    list_res = client.get("/api/patients?limit=1")
    assert list_res.status_code == 200
    patient_id = list_res.json()["patients"][0]["id"]

    response = client.get(f"/api/patients/{patient_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == patient_id
    assert "patient_code" in data
    assert "icu_stay_hours" in data
    assert "latest_vitals" in data
    assert "latest_labs" in data

    # Test 404 on non-existent patient
    res_404 = client.get("/api/patients/non-existent-uuid-99999")
    assert res_404.status_code == 404

def test_patient_vitals_trajectory_endpoint():
    list_res = client.get("/api/patients?limit=1")
    patient_id = list_res.json()["patients"][0]["id"]

    response = client.get(f"/api/patients/{patient_id}/vitals")
    assert response.status_code == 200
    data = response.json()
    assert data["patient_id"] == patient_id
    assert data["total_hours"] > 0
    assert len(data["trajectory"]) == data["total_hours"]

    first_point = data["trajectory"][0]
    assert "hour" in first_point
    assert "HR" in first_point
    assert "is_observed" in first_point
    assert "HR" in first_point["is_observed"]

def test_patient_labs_trajectory_endpoint():
    list_res = client.get("/api/patients?limit=1")
    patient_id = list_res.json()["patients"][0]["id"]

    response = client.get(f"/api/patients/{patient_id}/labs")
    assert response.status_code == 200
    data = response.json()
    assert data["patient_id"] == patient_id
    assert data["total_hours"] > 0
    assert len(data["trajectory"]) == data["total_hours"]

    first_point = data["trajectory"][0]
    assert "hour" in first_point
    assert "Lactate" in first_point
    assert "WBC" in first_point
    assert "is_observed" in first_point
    assert "Lactate" in first_point["is_observed"]

def test_patient_risk_timeline_endpoint():
    list_res = client.get("/api/patients?limit=1")
    patient_id = list_res.json()["patients"][0]["id"]

    response = client.get(f"/api/patients/{patient_id}/risk")
    assert response.status_code == 200
    data = response.json()
    assert data["patient_id"] == patient_id
    assert "current_risk" in data
    assert "calibrated_risk" in data
    assert "history" in data
    assert len(data["history"]) > 0

    first_h = data["history"][0]
    assert "hour" in first_h
    assert "risk_score" in first_h
    assert 0.0 <= first_h["risk_score"] <= 1.0
    assert first_h["risk_level"] in ("LOW", "MEDIUM", "HIGH")

def test_patient_missingness_diagnostics_endpoint():
    list_res = client.get("/api/patients?limit=1")
    patient_id = list_res.json()["patients"][0]["id"]

    response = client.get(f"/api/patients/{patient_id}/missingness")
    assert response.status_code == 200
    data = response.json()
    assert data["patient_id"] == patient_id
    assert 0.0 <= data["overall_completeness_pct"] <= 100.0
    assert 0.0 <= data["overall_missingness_pct"] <= 100.0
    assert abs((data["overall_completeness_pct"] + data["overall_missingness_pct"]) - 100.0) < 0.1
    assert "features" in data
    assert len(data["features"]) == 40

    first_feat = data["features"][0]
    assert "feature" in first_feat
    assert "category" in first_feat
    assert "observed_pct" in first_feat
    assert "missing_pct" in first_feat

def test_patient_explanation_endpoint():
    list_res = client.get("/api/patients?limit=1")
    patient_id = list_res.json()["patients"][0]["id"]

    response = client.get(f"/api/patients/{patient_id}/explanation")
    assert response.status_code == 200
    data = response.json()
    assert "top_features" in data
    assert len(data["top_features"]) > 0
    assert "summary" in data
    assert "disclaimer" in data

def test_alerts_lifecycle_endpoints():
    response = client.get("/api/alerts")
    assert response.status_code == 200
    data = response.json()
    assert "total" in data
    assert "active_count" in data
    assert "alerts" in data

    if data["total"] > 0:
        alert_id = data["alerts"][0]["id"]
        # Test acknowledge
        ack_res = client.post(f"/api/alerts/{alert_id}/acknowledge")
        assert ack_res.status_code == 200
        assert ack_res.json()["status"] == "ACKNOWLEDGED"

        # Test resolve
        res_res = client.post(f"/api/alerts/{alert_id}/resolve")
        assert res_res.status_code == 200
        assert res_res.json()["status"] == "RESOLVED"
        assert res_res.json()["resolved_at"] is not None

def test_dashboard_summary_endpoint():
    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert "total_patients" in data
    assert "icu_census" in data
    assert "high_risk_patients" in data
    assert "active_alerts_total" in data
    assert "average_calibrated_risk" in data
    assert 0.0 <= data["average_calibrated_risk"] <= 1.0

def test_dataset_analytics_endpoint():
    response = client.get("/api/analytics/dataset")
    assert response.status_code == 200
    data = response.json()
    assert "cohort_overview" in data
    assert "class_imbalance" in data
    assert "demographics" in data
    assert "category_average_missingness" in data
    assert "ranked_features" in data

def test_model_performance_endpoint():
    response = client.get("/api/analytics/model-performance")
    assert response.status_code == 200
    data = response.json()
    assert "ablation_comparison" in data
    assert "best_model_name" in data
    assert "calibration_temperature" in data
    assert "regulatory_disclaimer" in data
