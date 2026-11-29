import uuid
from typing import Optional
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey, JSON
from backend.app.models.base import Base, TimestampMixin

class Observation(Base, TimestampMixin):
    __tablename__ = "observations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id: Mapped[str] = mapped_column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), index=True, nullable=False)
    hour: Mapped[int] = mapped_column(Integer, nullable=False)
    
    # Storing measurements and binary missingness indicators
    vitals: Mapped[dict] = mapped_column(JSON, default=dict)
    labs: Mapped[dict] = mapped_column(JSON, default=dict)
    missingness_mask: Mapped[dict] = mapped_column(JSON, default=dict)
    sepsis_label: Mapped[Optional[int]] = mapped_column(Integer, default=0)

    # Relationships
    patient: Mapped["Patient"] = relationship("Patient", back_populates="observations")
