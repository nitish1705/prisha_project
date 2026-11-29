import uuid
from typing import Optional
from datetime import datetime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Float, ForeignKey, DateTime
from backend.app.models.base import Base, TimestampMixin

class Alert(Base, TimestampMixin):
    __tablename__ = "alerts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id: Mapped[str] = mapped_column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), index=True, nullable=False)
    prediction_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("predictions.id", ondelete="SET NULL"), nullable=True)
    
    severity: Mapped[str] = mapped_column(String(20), nullable=False) # LOW, MEDIUM, HIGH
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    message: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE") # ACTIVE, ACKNOWLEDGED, RESOLVED
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Relationships
    patient: Mapped["Patient"] = relationship("Patient", back_populates="alerts")
    prediction: Mapped[Optional["Prediction"]] = relationship("Prediction", back_populates="alerts")
