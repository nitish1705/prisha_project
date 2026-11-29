import uuid
from typing import List
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Float, Integer
from backend.app.models.base import Base, TimestampMixin

class Patient(Base, TimestampMixin):
    __tablename__ = "patients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    age: Mapped[float] = mapped_column(Float, nullable=False)
    gender: Mapped[int] = mapped_column(Integer, nullable=False) # 0 = Female, 1 = Male
    unit1: Mapped[float] = mapped_column(Float, nullable=True)
    unit2: Mapped[float] = mapped_column(Float, nullable=True)
    hosp_adm_time: Mapped[float] = mapped_column(Float, default=0.0)
    icu_stay_hours: Mapped[int] = mapped_column(Integer, default=1)
    
    # Latest risk assessment summary
    current_risk: Mapped[float] = mapped_column(Float, default=0.0)
    calibrated_risk: Mapped[float] = mapped_column(Float, default=0.0)
    risk_level: Mapped[str] = mapped_column(String(20), default="LOW")

    # Relationships
    observations: Mapped[List["Observation"]] = relationship("Observation", back_populates="patient", cascade="all, delete-orphan")
    predictions: Mapped[List["Prediction"]] = relationship("Prediction", back_populates="patient", cascade="all, delete-orphan")
    alerts: Mapped[List["Alert"]] = relationship("Alert", back_populates="patient", cascade="all, delete-orphan")
