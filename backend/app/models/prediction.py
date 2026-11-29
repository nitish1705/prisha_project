import uuid
from typing import List
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Float, Integer, ForeignKey
from backend.app.models.base import Base, TimestampMixin

class Prediction(Base, TimestampMixin):
    __tablename__ = "predictions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id: Mapped[str] = mapped_column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), index=True, nullable=False)
    model_version: Mapped[str] = mapped_column(String(100), default="hybrid-lstm-gru-v1", nullable=False)
    
    window_start_hour: Mapped[int] = mapped_column(Integer, nullable=False)
    window_end_hour: Mapped[int] = mapped_column(Integer, nullable=False)
    
    raw_probability: Mapped[float] = mapped_column(Float, nullable=False)
    calibrated_probability: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(20), nullable=False) # LOW, MEDIUM, HIGH

    # Relationships
    patient: Mapped["Patient"] = relationship("Patient", back_populates="predictions")
    explanations: Mapped[List["Explanation"]] = relationship("Explanation", back_populates="prediction", cascade="all, delete-orphan")
    alerts: Mapped[List["Alert"]] = relationship("Alert", back_populates="prediction")
