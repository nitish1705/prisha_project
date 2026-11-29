import pytest
from datetime import timedelta
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.database import SessionLocal, init_db
from backend.app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token
)
from backend.app.services.auth_service import AuthService

client = TestClient(app)

@pytest.fixture(scope="module", autouse=True)
def setup_auth_database():
    """Initializes schema and seeds demo accounts."""
    init_db()
    with SessionLocal() as db:
        AuthService.seed_default_users(db)

def test_password_hashing_and_verification():
    raw_pwd = "SecureClinicalPassword2026!"
    hashed = hash_password(raw_pwd)

    assert hashed != raw_pwd
    assert verify_password(raw_pwd, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False

def test_jwt_token_encoding_and_decoding():
    user_id = "test-uuid-12345"
    token = create_access_token(subject=user_id, role="clinician", name="Dr. Test")
    payload = decode_access_token(token)

    assert payload is not None
    assert payload["sub"] == user_id
    assert payload["role"] == "clinician"
    assert payload["name"] == "Dr. Test"
    assert "exp" in payload

    # Test corrupted token decoding
    assert decode_access_token("corrupted.token.value") is None

def test_login_demo_clinician_success():
    payload = {
        "email": "clinician@sepsis.org",
        "password": "Clinician123!"
    }
    response = client.post("/api/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["role"] == "clinician"
    assert data["name"] == "Dr. Sarah Chen, MD"
    assert data["email"] == "clinician@sepsis.org"

def test_login_demo_researcher_success():
    payload = {
        "email": "researcher@sepsis.org",
        "password": "Research123!"
    }
    response = client.post("/api/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert "access_token" in data
    assert data["role"] == "researcher"

def test_login_invalid_credentials():
    # Wrong password
    res_bad_pw = client.post("/api/auth/login", json={
        "email": "clinician@sepsis.org",
        "password": "WrongPassword999!"
    })
    assert res_bad_pw.status_code == 401

    # Non-existent email
    res_bad_email = client.post("/api/auth/login", json={
        "email": "nonexistent@hospital.org",
        "password": "SomePassword123!"
    })
    assert res_bad_email.status_code == 401

def test_register_and_login_new_user():
    import uuid
    unique_email = f"marcus_{uuid.uuid4().hex[:8]}@icu-center.org"
    register_payload = {
        "name": "Dr. Marcus Vance",
        "email": unique_email,
        "password": "ClinicalVancePass456!",
        "role": "clinician"
    }
    reg_res = client.post("/api/auth/register", json=register_payload)
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert reg_data["email"] == unique_email
    assert reg_data["name"] == "Dr. Marcus Vance"
    assert reg_data["role"] == "clinician"

    # Duplicate registration fails
    dup_res = client.post("/api/auth/register", json=register_payload)
    assert dup_res.status_code == 400

    # Log in with newly registered account
    login_res = client.post("/api/auth/login", json={
        "email": unique_email,
        "password": "ClinicalVancePass456!"
    })
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()

def test_get_current_user_profile():
    # 1. Login to obtain JWT
    login_res = client.post("/api/auth/login", json={
        "email": "clinician@sepsis.org",
        "password": "Clinician123!"
    })
    token = login_res.json()["access_token"]

    # 2. Access /api/auth/me with valid Bearer header
    headers = {"Authorization": f"Bearer {token}"}
    me_res = client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    me_data = me_res.json()
    assert me_data["email"] == "clinician@sepsis.org"
    assert me_data["role"] == "clinician"
    assert me_data["name"] == "Dr. Sarah Chen, MD"

def test_get_current_user_unauthorized():
    # Missing Authorization header
    res_no_auth = client.get("/api/auth/me")
    assert res_no_auth.status_code == 401

    # Malformed token
    res_bad_auth = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.fake.token"})
    assert res_bad_auth.status_code == 401
