import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.app.models.base import Base
from backend.app.models import Patient, Observation, Prediction, Explanation, Alert, User

# In-memory SQLite engine dedicated to test suite
TEST_DB_URL = "sqlite:///:memory:"
engine = create_engine(TEST_DB_URL)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)

def test_database_patient_flow(db_session):
    # 1. Create Patient
    patient = Patient(
        patient_code="P000001",
        age=68.5,
        gender=1,
        unit1=1.0,
        unit2=0.0,
        hosp_adm_time=-0.03,
        icu_stay_hours=12,
        current_risk=0.87,
        calibrated_risk=0.89,
        risk_level="HIGH"
    )
    db_session.add(patient)
    db_session.commit()
    db_session.refresh(patient)
    assert patient.id is not None
    assert patient.patient_code == "P000001"

    # 2. Add Observation with missingness mask
    obs = Observation(
        patient_id=patient.id,
        hour=12,
        vitals={"HR": 105, "MAP": 64.2, "Temp": 38.4, "Resp": 28},
        labs={"Lactate": 3.4, "WBC": 16.2},
        missingness_mask={"HR": 0, "MAP": 0, "Temp": 0, "Resp": 0, "Lactate": 0, "TroponinI": 1},
        sepsis_label=0
    )
    db_session.add(obs)
    db_session.commit()
    assert len(patient.observations) == 1
    assert patient.observations[0].missingness_mask["TroponinI"] == 1

    # 3. Add Prediction
    pred = Prediction(
        patient_id=patient.id,
        model_version="hybrid-lstm-gru-v1",
        window_start_hour=1,
        window_end_hour=12,
        raw_probability=0.84,
        calibrated_probability=0.89,
        risk_level="HIGH"
    )
    db_session.add(pred)
    db_session.commit()
    db_session.refresh(pred)
    assert pred.id is not None

    # 4. Add Explanation (XAI feature contributions)
    exp1 = Explanation(
        prediction_id=pred.id,
        feature_name="Lactate",
        feature_value=3.4,
        contribution=0.28,
        direction="positive",
        rank=1
    )
    exp2 = Explanation(
        prediction_id=pred.id,
        feature_name="MAP",
        feature_value=64.2,
        contribution=0.21,
        direction="positive",
        rank=2
    )
    db_session.add_all([exp1, exp2])
    db_session.commit()
    assert len(pred.explanations) == 2
    assert pred.explanations[0].feature_name == "Lactate"

    # 5. Add Alert
    alert = Alert(
        patient_id=patient.id,
        prediction_id=pred.id,
        severity="HIGH",
        risk_score=0.89,
        message="Patient P000001 exceeded high-risk sepsis threshold (89% calibrated risk)",
        status="ACTIVE"
    )
    db_session.add(alert)
    db_session.commit()
    assert len(patient.alerts) == 1
    assert patient.alerts[0].severity == "HIGH"
