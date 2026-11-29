from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_get_model_info():
    response = client.get("/api/predictions/model-info")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ready"
    assert data["input_dimension"] == 80
    assert data["temporal_window_size_hours"] == 12

def test_score_patient_endpoint():
    # 6 hours of ICU observations with acute deterioration (tachycardia, hypotension, hyperlactatemia)
    payload = {
        "patient_id": "P_TEST_001",
        "observations": [
            {"hour": 1, "HR": 82.0, "MAP": 85.0, "Temp": 37.0, "Resp": 16.0, "Lactate": 1.2, "WBC": 8.5},
            {"hour": 2, "HR": 88.0, "MAP": 82.0, "Temp": 37.2, "Resp": 18.0},
            {"hour": 3, "HR": 94.0, "MAP": 78.0, "Temp": 37.5, "Resp": 20.0},
            {"hour": 4, "HR": 105.0, "MAP": 72.0, "Temp": 38.1, "Resp": 24.0, "Lactate": 2.6},
            {"hour": 5, "HR": 115.0, "MAP": 66.0, "Temp": 38.6, "Resp": 28.0},
            {"hour": 6, "HR": 122.0, "MAP": 58.0, "Temp": 39.0, "Resp": 32.0, "Lactate": 4.1, "WBC": 18.2}
        ]
    }

    response = client.post("/api/predictions/score", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert data["patient_id"] == "P_TEST_001"
    assert "risk_score" in data
    assert 0.0 <= data["risk_score"] <= 1.0
    assert data["risk_level"] in ("LOW", "MEDIUM", "HIGH")
    assert "raw_probability" in data
    assert "calibrated_probability" in data
    assert data["window_hours_evaluated"] == 6

def test_explain_patient_endpoint():
    payload = {
        "patient_id": "P_TEST_001",
        "observations": [
            {"hour": 1, "HR": 85.0, "MAP": 80.0, "Temp": 37.1, "Resp": 18.0, "Lactate": 1.5},
            {"hour": 2, "HR": 92.0, "MAP": 76.0, "Temp": 37.6, "Resp": 22.0},
            {"hour": 3, "HR": 110.0, "MAP": 64.0, "Temp": 38.5, "Resp": 26.0, "Lactate": 3.4, "WBC": 16.0}
        ]
    }

    response = client.post("/api/predictions/explain", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert data["patient_id"] == "P_TEST_001"
    assert "top_features" in data
    assert len(data["top_features"]) <= 5
    for feat in data["top_features"]:
        assert "name" in feat
        assert "contribution" in feat
        assert feat["direction"] in ("positive", "negative")
        assert "unit" in feat
    assert "summary" in data
    assert "disclaimer" in data

def test_alerts_send_test_email():
    payload = {
        "recipient_email": "test-nurse@hospital.org",
        "patient_id": "P_TEST_999",
        "risk_score": 0.89,
        "patient_bed": "ICU-Bed-09"
    }
    response = client.post("/api/alerts/send-test-email", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["recipient_email"] == "test-nurse@hospital.org"
    assert data["patient_id"] == "P_TEST_999"
    assert data["risk_score"] == 0.89
    assert "delivery_status" in data

def test_alerts_email_logs():
    response = client.get("/api/alerts/email-logs?limit=5")
    assert response.status_code == 200
    data = response.json()
    assert "total_dispatched" in data
    assert "logs" in data
    assert isinstance(data["logs"], list)
