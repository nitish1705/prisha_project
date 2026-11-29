import os
import pytest
import torch
import numpy as np
from ml.src.models import build_model
from ml.src.explain import SepsisExplainer, plot_explanation_waterfall
from ml.src.dataset_loader import ALL_CLINICAL_FEATURES

def test_sepsis_explainer_integrated_gradients():
    model, _ = build_model("proposed", hidden_dim=32, num_layers=1)
    explainer = SepsisExplainer(model, feature_names=ALL_CLINICAL_FEATURES, n_steps=10)

    # 1 patient, 12 hours, 80 features
    window = torch.randn(1, 12, 80)
    raw_vals = np.random.uniform(50, 120, size=(12, 40))

    result = explainer.explain(window, raw_values_window=raw_vals, top_n=5)

    assert "current_risk" in result
    assert 0.0 <= result["current_risk"] <= 1.0
    assert result["risk_level"] in ("LOW", "MEDIUM", "HIGH")
    assert "disclaimer" in result

    # Check top features
    top_features = result["top_features"]
    assert len(top_features) == 5
    for feat in top_features:
        assert "name" in feat
        assert "contribution" in feat
        assert feat["direction"] in ("positive", "negative")
        assert "unit" in feat
        assert "value_contribution" in feat
        assert "missingness_contribution" in feat

def test_plot_explanation_waterfall(tmp_path):
    output_png = str(tmp_path / "test_explanation.png")
    mock_explanation = {
        "current_risk": 0.84,
        "risk_level": "HIGH",
        "top_features": [
            {"name": "Lactate", "contribution": 0.35, "direction": "positive", "observed_value": 3.8, "unit": "mmol/L"},
            {"name": "MAP", "contribution": 0.22, "direction": "positive", "observed_value": 62.0, "unit": "mmHg"},
            {"name": "HR", "contribution": 0.18, "direction": "positive", "observed_value": 110.0, "unit": "bpm"},
            {"name": "Resp", "contribution": -0.08, "direction": "negative", "observed_value": 18.0, "unit": "breaths/min"},
            {"name": "WBC", "contribution": 0.05, "direction": "positive", "observed_value": 14.5, "unit": "10^3/µL"}
        ]
    }

    plot_path = plot_explanation_waterfall(mock_explanation, patient_id="P000001", output_path=output_png)
    assert os.path.exists(plot_path)
    assert os.path.getsize(plot_path) > 1000
