from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "disclaimer" in data

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "timestamp" in data

def test_system_info_endpoint():
    response = client.get("/api/info")
    assert response.status_code == 200
    data = response.json()
    assert "PhysioNet" in data["dataset"]
    assert data["input_features"]["total_clinical_variables"] == 40
    assert data["input_features"]["missingness_indicators_count"] == 40
    assert data["input_features"]["total_model_input_dimension"] == 80
    assert data["default_temporal_window_hours"] == 12

def test_process_time_header():
    response = client.get("/health")
    assert "X-Process-Time" in response.headers
