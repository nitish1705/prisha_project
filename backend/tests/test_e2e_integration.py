import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from backend.app.main import app

ARTIFACTS_DIR = Path(__file__).resolve().parents[2] / "artifacts"

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client

def test_e2e_system_metadata_and_regulatory_compliance(client):
    """
    E2E Verification 1: System info and persistent Rule 48 research disclaimer.
    """
    response = client.get("/api/info")
    assert response.status_code == 200
    info = response.json()
    assert "PhysioNet" in info["dataset"]
    assert info["model_architecture"] == "Hybrid LSTM-GRU with Explicit Missingness-Aware Masking"
    assert info["input_features"]["total_clinical_variables"] == 40
    assert info["input_features"]["total_model_input_dimension"] == 80
    assert info["default_temporal_window_hours"] == 12
    assert "Academic research prototype" in info["regulatory_disclaimer"]

def test_e2e_patient_census_to_detail_pipeline(client):
    """
    E2E Verification 2: Patient census pagination, risk stratification, and multi-modal trajectory retrieval.
    """
    # 1. Fetch dashboard summary
    summary_resp = client.get("/api/dashboard/summary")
    assert summary_resp.status_code == 200
    summary = summary_resp.json()
    assert summary["total_patients"] > 0
    assert "high_risk_patients" in summary
    assert "medium_risk_patients" in summary
    assert "low_risk_patients" in summary
    assert "average_calibrated_risk" in summary

    # 2. Fetch patient directory
    patients_resp = client.get("/api/patients?limit=10")
    assert patients_resp.status_code == 200
    patients_data = patients_resp.json()
    assert len(patients_data["patients"]) > 0
    test_patient = patients_data["patients"][0]
    pid = test_patient["id"]

    # 3. Fetch comprehensive patient detail
    detail_resp = client.get(f"/api/patients/{pid}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["id"] == pid
    assert detail["patient_code"] == test_patient["patient_code"]
    assert detail["icu_stay_hours"] > 0
    assert "latest_vitals" in detail
    assert "latest_labs" in detail

    # 4. Fetch vital signs trajectory
    vitals_resp = client.get(f"/api/patients/{pid}/vitals")
    assert vitals_resp.status_code == 200
    vitals = vitals_resp.json()
    assert "trajectory" in vitals
    assert len(vitals["trajectory"]) > 0
    first_pt = vitals["trajectory"][0]
    assert "hour" in first_pt
    assert "HR" in first_pt
    assert "MAP" in first_pt

    # 5. Fetch lab trajectory
    labs_resp = client.get(f"/api/patients/{pid}/labs")
    assert labs_resp.status_code == 200
    labs = labs_resp.json()
    assert "trajectory" in labs

    # 6. Fetch missingness diagnostics
    miss_resp = client.get(f"/api/patients/{pid}/missingness")
    assert miss_resp.status_code == 200
    miss = miss_resp.json()
    assert "overall_missingness_pct" in miss
    assert "features" in miss
    assert miss["patient_id"] == pid

    # 7. Fetch Integrated Gradients explanation
    exp_resp = client.get(f"/api/patients/{pid}/explanation")
    assert exp_resp.status_code == 200
    exp = exp_resp.json()
    assert exp["patient_id"] == pid
    assert "top_features" in exp

def test_e2e_live_simulation_and_explainability_scoring(client):
    """
    E2E Verification 3: Live 12-hour simulation sequence inference, calibration, and attributions.
    """
    simulated_observations = [
        {"hour": 1, "HR": 78, "MAP": 84, "Resp": 16, "Temp": 37.0, "Lactate": 1.1},
        {"hour": 2, "HR": 82, "MAP": 82, "Resp": 17, "Temp": 37.2},
        {"hour": 3, "HR": 88, "MAP": 80, "Resp": 18, "Temp": 37.4},
        {"hour": 4, "HR": 94, "MAP": 76, "Resp": 20, "Temp": 37.8, "Lactate": 1.8},
        {"hour": 5, "HR": 102, "MAP": 72, "Resp": 22, "Temp": 38.2},
        {"hour": 6, "HR": 110, "MAP": 68, "Resp": 24, "Temp": 38.6, "WBC": 15.2},
        {"hour": 7, "HR": 115, "MAP": 64, "Resp": 26, "Temp": 38.9},
        {"hour": 8, "HR": 120, "MAP": 60, "Resp": 28, "Temp": 39.1, "Lactate": 3.4},
        {"hour": 9, "HR": 124, "MAP": 56, "Resp": 30, "Temp": 39.3},
        {"hour": 10, "HR": 128, "MAP": 52, "Resp": 32, "Temp": 39.4, "Platelets": 85},
        {"hour": 11, "HR": 130, "MAP": 50, "Resp": 33, "Temp": 39.5},
        {"hour": 12, "HR": 134, "MAP": 48, "Resp": 34, "Temp": 39.6, "Lactate": 5.2, "Creatinine": 2.9}
    ]

    score_payload = {
        "patient_id": "P_E2E_SIM_001",
        "observations": simulated_observations
    }

    score_resp = client.post("/api/predictions/score", json=score_payload)
    assert score_resp.status_code == 200
    score_data = score_resp.json()

    assert score_data["patient_id"] == "P_E2E_SIM_001"
    assert "risk_score" in score_data
    assert 0.0 <= score_data["risk_score"] <= 1.0
    assert score_data["risk_level"] in ("LOW", "MEDIUM", "HIGH")
    assert "raw_probability" in score_data
    assert "calibrated_probability" in score_data
    assert score_data["window_hours_evaluated"] == 12

    # Explainability request
    exp_resp = client.post("/api/predictions/explain", json=score_payload)
    assert exp_resp.status_code == 200
    exp_data = exp_resp.json()

    assert exp_data["patient_id"] == "P_E2E_SIM_001"
    assert exp_data["risk_score"] == score_data["risk_score"]
    assert len(exp_data["top_features"]) > 0
    for feat in exp_data["top_features"]:
        assert "name" in feat
        assert "contribution" in feat
        assert "value_contribution" in feat
        assert "missingness_contribution" in feat

def test_e2e_authentication_and_alerts_lifecycle(client):
    """
    E2E Verification 4: Clinician authentication, token authorization, and alert lifecycle.
    """
    # 1. Login as Clinician
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "clinician@sepsis.org", "password": "Clinician123!"}
    )
    assert login_resp.status_code == 200
    auth_data = login_resp.json()
    token = auth_data["access_token"]
    assert auth_data["role"] == "clinician"

    headers = {"Authorization": f"Bearer {token}"}

    # 2. Verify /auth/me
    me_resp = client.get("/api/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "clinician@sepsis.org"

    # 3. Query alerts
    alerts_resp = client.get("/api/alerts?status=ACTIVE")
    assert alerts_resp.status_code == 200
    alerts_data = alerts_resp.json()

    if alerts_data["alerts"]:
        alert = alerts_data["alerts"][0]
        alert_id = alert["id"]

        # 4. Acknowledge alert
        ack_resp = client.post(f"/api/alerts/{alert_id}/acknowledge", headers=headers)
        assert ack_resp.status_code == 200
        assert ack_resp.json()["status"] == "ACKNOWLEDGED"

        # 5. Resolve alert with notes
        resolve_resp = client.post(
            f"/api/alerts/{alert_id}/resolve",
            json={"notes": "IV fluid resuscitation 30mL/kg completed. Blood cultures drawn."},
            headers=headers
        )
        assert resolve_resp.status_code == 200
        assert resolve_resp.json()["status"] == "RESOLVED"

def test_e2e_model_performance_and_ablation_benchmarks(client):
    """
    E2E Verification 5: Model ablation metrics, ECE calibration gains, and dataset analytics.
    """
    # 1. Model performance
    perf_resp = client.get("/api/analytics/model-performance")
    assert perf_resp.status_code == 200
    perf = perf_resp.json()

    assert "ablation_comparison" in perf
    assert len(perf["ablation_comparison"]) == 5
    assert "Proposed" in perf["best_model_name"]
    summary_path = ARTIFACTS_DIR / "calibration_summary.json"
    summary = json.loads(summary_path.read_text())
    assert perf["calibration_temperature"] == pytest.approx(summary["temperature"], abs=0.0001)
    model_info = client.get("/api/predictions/model-info").json()
    assert perf["calibration_temperature"] == model_info["optimal_temperature_T"]

    # Verify proposed model outperforming unmasked baselines
    proposed = perf["ablation_comparison"]["proposed"]
    baseline_a = perf["ablation_comparison"]["baseline_a"]
    assert proposed["test_metrics"]["auprc"] > baseline_a["test_metrics"]["auprc"]

    # 2. Dataset analytics
    data_resp = client.get("/api/analytics/dataset")
    assert data_resp.status_code == 200
    dataset = data_resp.json()
    saved_statistics = json.loads((ARTIFACTS_DIR / "dataset_statistics.json").read_text())
    assert dataset["cohort_overview"] == saved_statistics["cohort_overview"]
    training_statistics = json.loads((ARTIFACTS_DIR / "training_statistics.json").read_text())
    assert dataset["training_statistics"] == training_statistics
