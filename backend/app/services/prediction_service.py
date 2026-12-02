import os
import sys
import time
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any, Tuple
import numpy as np
import pandas as pd
import torch

from backend.app.core.config import settings
from ml.src.models import build_model, HybridLSTMGRU
from ml.src.preprocessing import SepsisPreprocessor
from ml.src.calibration import TemperatureScalingCalibrator
from ml.src.explain import SepsisExplainer
from ml.src.dataset_loader import ALL_CLINICAL_FEATURES
from ml.src.windows import create_sliding_windows

class SepsisPredictionService:
    """
    Singleton inference service orchestrating preprocessing, recurrent hybrid model inference,
    post-hoc calibration, and Integrated Gradients explainability.
    """
    _instance: Optional["SepsisPredictionService"] = None

    def __init__(self):
        self.device = torch.device("cpu") # Fast CPU inference for individual patient windows
        self.preprocessor: Optional[SepsisPreprocessor] = None
        self.model: Optional[HybridLSTMGRU] = None
        self.calibrator: Optional[TemperatureScalingCalibrator] = None
        self.explainer: Optional[SepsisExplainer] = None
        self.is_ready: bool = False
        
        self.load_artifacts()

    @classmethod
    def get_instance(cls) -> "SepsisPredictionService":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def load_artifacts(self) -> None:
        """Loads trained model weights, preprocessor, and calibration parameters."""
        prep_path = settings.PREPROCESSOR_PATH
        model_path = settings.MODEL_PATH
        cal_path = settings.CALIBRATION_PATH

        try:
            if os.path.isfile(prep_path):
                self.preprocessor = SepsisPreprocessor.load(prep_path)
            
            if os.path.isfile(model_path):
                state_dict = torch.load(model_path, map_location=self.device, weights_only=True)
                hidden_dim = state_dict["lstm_branch.weight_hh_l0"].shape[1]
                self.model, _ = build_model("proposed", hidden_dim=hidden_dim, num_layers=2)
                self.model.load_state_dict(state_dict)
                self.model.eval()

            if os.path.isfile(cal_path):
                self.calibrator = TemperatureScalingCalibrator.load(cal_path)

            if self.model and self.preprocessor:
                self.explainer = SepsisExplainer(self.model, feature_names=self.preprocessor.feature_columns, n_steps=20)
                self.is_ready = True
                print("✓ SepsisPredictionService successfully initialized and ready.")
        except Exception as e:
            print(f"Warning: SepsisPredictionService failed to load artifacts: {e}")
            self.is_ready = False

    def _prepare_patient_dataframe(self, observations: List[Dict[str, Any]]) -> pd.DataFrame:
        """Converts incoming observation list into ordered DataFrame matching PhysioNet schema."""
        rows = []
        for obs in observations:
            row = {}
            for col in ALL_CLINICAL_FEATURES:
                row[col] = obs.get(col, np.nan)
            rows.append(row)
            
        df = pd.DataFrame(rows)
        for col in ALL_CLINICAL_FEATURES:
            df[col] = pd.to_numeric(df[col], errors="coerce")

        # Fill standard demographic defaults if missing
        if "Age" in df.columns and df["Age"].isna().all():
            df["Age"] = 65.0
        if "Gender" in df.columns and df["Gender"].isna().all():
            df["Gender"] = 1.0
        return df

    def predict(
        self,
        observations: List[Dict[str, Any]],
        patient_id: str = "P_UNKNOWN"
    ) -> Dict[str, Any]:
        """
        Executes end-to-end sepsis risk prediction on an hourly clinical sequence.
        """
        if not self.is_ready or self.model is None or self.preprocessor is None:
            raise RuntimeError("ML inference artifacts are not fully loaded on server.")

        df = self._prepare_patient_dataframe(observations)
        seq_len = len(df)

        # 1. Preprocess with missingness indicator masks
        features, targets, _ = self.preprocessor.transform_patient(df, include_missingness_mask=True)

        # 2. Extract sliding window (latest 12 hours with pre-padding if short)
        windows, _, _ = create_sliding_windows(
            features, targets, window_size=12, stride=1, pad_early_hours=True
        )
        
        # Take the most recent window
        latest_window = windows[-1:] # shape: (1, 12, 80)
        x_tensor = torch.tensor(latest_window, dtype=torch.float32, device=self.device)

        # 3. Model forward pass
        with torch.no_grad():
            res = self.model(x_tensor)
            raw_logit = float(res[0].item())
            raw_prob = float(res[1].item())

        # 4. Temperature scaling calibration
        if self.calibrator and self.calibrator.is_fitted:
            cal_prob = float(self.calibrator.calibrate(np.array([raw_logit]))[0])
        else:
            cal_prob = raw_prob

        # 5. Risk classification
        if cal_prob >= 0.70:
            risk_level = "HIGH"
        elif cal_prob >= 0.30:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        now_iso = datetime.now(timezone.utc).isoformat()

        return {
            "patient_id": patient_id,
            "risk_score": round(cal_prob, 4),
            "risk_level": risk_level,
            "raw_probability": round(raw_prob, 4),
            "calibrated_probability": round(cal_prob, 4),
            "model_version": "hybrid-lstm-gru-missingness-v1",
            "window_hours_evaluated": seq_len,
            "timestamp": now_iso
        }

    def explain(
        self,
        observations: List[Dict[str, Any]],
        patient_id: str = "P_UNKNOWN",
        top_n: int = 5
    ) -> Dict[str, Any]:
        """
        Computes Integrated Gradients feature attributions for the most recent observation window.
        """
        if not self.is_ready or self.explainer is None or self.preprocessor is None:
            raise RuntimeError("Explainability service is not fully initialized.")

        df = self._prepare_patient_dataframe(observations)
        features, targets, raw_vals = self.preprocessor.transform_patient(df, include_missingness_mask=True)

        windows, _, _ = create_sliding_windows(
            features, targets, window_size=12, stride=1, pad_early_hours=True
        )
        latest_window = windows[-1:] # (1, 12, 80)
        x_tensor = torch.tensor(latest_window, dtype=torch.float32, device=self.device)

        # Sub-slice raw values to match window length (up to 12)
        raw_window = raw_vals[-min(len(raw_vals), 12):]

        temperature = self.calibrator.temperature if self.calibrator and self.calibrator.is_fitted else 1.0
        explanation = self.explainer.explain(
            x_tensor, raw_values_window=raw_window, top_n=top_n, temperature=temperature
        )
        
        # Construct summary sentence
        top_names = [f["name"] for f in explanation["top_features"] if f["direction"] == "positive"]
        summary = (
            f"Top inputs that increased the model logit: {', '.join(top_names[:3])}."
            if top_names else "The displayed inputs lowered or had little effect on the model logit."
        )

        now_iso = datetime.now(timezone.utc).isoformat()

        return {
            "patient_id": patient_id,
            "risk_score": explanation["current_risk"],
            "risk_level": explanation["risk_level"],
            "top_features": explanation["top_features"],
            "summary": summary,
            "timestamp": now_iso,
            "disclaimer": explanation["disclaimer"]
        }

prediction_service = SepsisPredictionService.get_instance()
