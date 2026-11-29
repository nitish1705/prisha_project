import uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Float, Integer, ForeignKey
from backend.app.models.base import Base, TimestampMixin

class Explanation(Base, TimestampMixin):
    __tablename__ = "explanations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    prediction_id: Mapped[str] = mapped_column(String(36), ForeignKey("predictions.id", ondelete="CASCADE"), index=True, nullable=False)
    
    feature_name: Mapped[str] = mapped_column(String(100), nullable=False)
    feature_value: Mapped[float] = mapped_column(Float, nullable=False)
    contribution: Mapped[float] = mapped_column(Float, nullable=False) # SHAP attribution value
    direction: Mapped[str] = mapped_column(String(20), nullable=False) # 'positive' (increases risk), 'negative' (decreases risk)
    rank: Mapped[int] = mapped_column(Integer, default=1)

    # Relationship
    prediction: Mapped["Prediction"] = relationship("Prediction", back_populates="explanations")
