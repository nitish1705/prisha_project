"""
Explainable AI (XAI) module for Sepsis Risk Prediction.
Implements Integrated Gradients and Temporal Feature Attribution for recurrent neural networks.
Answers: Why did the model assign this patient an elevated risk score?
"""

import os
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Union, Any
import numpy as np
import torch
import torch.nn as nn
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

# Ensure project root is on sys.path for direct execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from ml.src.dataset_loader import (
    ALL_CLINICAL_FEATURES,
    VITAL_SIGNS,
    LAB_VARIABLES,
    DEMOGRAPHIC_VARIABLES
)

class SepsisExplainer:
    """
    Computes patient-specific feature attributions using path-integrated gradients
    across the 12-hour temporal observation window.
    """
    def __init__(
        self,
        model: nn.Module,
        feature_names: Optional[List[str]] = None,
        n_steps: int = 25
    ):
        self.model = model
        self.feature_names = feature_names or list(ALL_CLINICAL_FEATURES)
        self.n_steps = n_steps
        self.model.eval()

    def explain(
        self,
        window_tensor: torch.Tensor,
        raw_values_window: Optional[np.ndarray] = None,
        top_n: int = 5,
        temperature: float = 1.0,
    ) -> Dict[str, Any]:
        """
        Computes Integrated Gradients for a single patient window [1, seq_len, input_dim].
        
        Args:
            window_tensor: Tensor of shape (1, seq_len, input_dim) or (seq_len, input_dim).
            raw_values_window: Optional original unimputed/unscaled values for display.
            top_n: Number of top driving features to return in summary.
            temperature: Scale applied to the displayed probability. Attributions explain the raw logit.
        
        Returns:
            Dict containing current_risk, top_features (value, attribution, direction),
            and detailed temporal attribution breakdown.
        """
        if window_tensor.dim() == 2:
            window_tensor = window_tensor.unsqueeze(0)

        device = next(self.model.parameters()).device
        x = window_tensor.to(device).clone().detach()

        # Step 1: Forward pass to get model probability and logit
        with torch.no_grad():
            res = self.model(x)
            logits = res[0]
            current_risk = float(torch.sigmoid(logits / temperature).item())

        # Step 2: Integrated Gradients from neutral baseline (all-zeros)
        baseline = torch.zeros_like(x)
        diff = x - baseline
        grads_sum = torch.zeros_like(x)

        # Numerical integration along straight path
        for alpha in np.linspace(0.0, 1.0, self.n_steps + 1)[1:]:
            interpolated = baseline + float(alpha) * diff
            interpolated.requires_grad_(True)

            out = self.model(interpolated)
            target_logit = out[0].squeeze() # Explain the pre-sigmoid logit

            self.model.zero_grad()
            if interpolated.grad is not None:
                interpolated.grad.zero_()

            target_logit.backward()
            grads_sum += interpolated.grad.detach()

        # Integrated Gradients = (diff) * avg(grads)
        integrated_grads = (diff * (grads_sum / self.n_steps)).squeeze(0).cpu().numpy() # (seq_len, input_dim)

        # Step 2b: Completeness check (sum of IG should approximate F(x) - F(baseline))
        with torch.no_grad():
            baseline_res = self.model(baseline)
            baseline_logit = float(baseline_res[0].item())
        input_logit = float(logits.item())
        attribution_sum = float(np.sum(integrated_grads))
        expected_diff = input_logit - baseline_logit
        completeness_error = abs(attribution_sum - expected_diff)
        completeness_relative = completeness_error / (abs(expected_diff) + 1e-8)

        # Step 3: Aggregate attributions across temporal window
        # Features are: [scaled_x (40 features), missingness_mask (40 features)] if input_dim == 80
        input_dim = integrated_grads.shape[-1]
        num_orig_features = len(self.feature_names)
        
        # Attribution of values vs missingness masks
        val_attributions = np.sum(integrated_grads[:, :num_orig_features], axis=0)
        
        if input_dim >= 2 * num_orig_features:
            mask_attributions = np.sum(integrated_grads[:, num_orig_features:2*num_orig_features], axis=0)
        else:
            mask_attributions = np.zeros(num_orig_features)

        # Combined feature importance
        total_feature_attributions = val_attributions + mask_attributions

        # Most recent observed raw values (last hour of window)
        latest_raw = {}
        if raw_values_window is not None:
            latest_row = raw_values_window[-1]
            for i, feat in enumerate(self.feature_names):
                val = latest_row[i] if i < len(latest_row) else np.nan
                latest_raw[feat] = float(val) if not np.isnan(val) else None

        # Build feature attribution records
        feature_records = []
        for i, feat in enumerate(self.feature_names):
            attr_val = float(total_feature_attributions[i])
            val_attr = float(val_attributions[i])
            mask_attr = float(mask_attributions[i])
            direction = "positive" if attr_val >= 0 else "negative"
            
            unit = self._get_feature_unit(feat)
            feature_records.append({
                "name": feat,
                "contribution": round(attr_val, 4),
                "direction": direction,
                "value_contribution": round(val_attr, 4),
                "missingness_contribution": round(mask_attr, 4),
                "observed_value": latest_raw.get(feat, None),
                "unit": unit
            })

        # Sort by absolute attribution magnitude
        feature_records.sort(key=lambda item: abs(item["contribution"]), reverse=True)
        top_features = feature_records[:top_n]

        # Determine clinical risk tier
        if current_risk >= 0.70:
            risk_level = "HIGH"
        elif current_risk >= 0.30:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        return {
            "current_risk": round(current_risk, 4),
            "risk_level": risk_level,
            "top_features": top_features,
            "all_features": feature_records,
            "completeness_check": {
                "attribution_sum": round(attribution_sum, 6),
                "expected_diff": round(expected_diff, 6),
                "absolute_error": round(completeness_error, 6),
                "relative_error": round(completeness_relative, 6),
                "passed": completeness_relative < 0.10
            },
            "disclaimer": "Model-derived attribution. Reflects feature impact on mathematical risk score, not a clinical diagnosis. Attributions have not been validated by domain experts."
        }

    def _get_feature_unit(self, name: str) -> str:
        units = {
            "HR": "bpm", "O2Sat": "%", "Temp": "°C", "SBP": "mmHg", "MAP": "mmHg",
            "DBP": "mmHg", "Resp": "breaths/min", "Lactate": "mmol/L", "WBC": "10^3/µL",
            "Platelets": "10^3/µL", "Creatinine": "mg/dL", "BUN": "mg/dL", "Glucose": "mg/dL",
            "pH": "", "PaCO2": "mmHg", "BaseExcess": "mEq/L", "FiO2": "%", "Age": "years"
        }
        return units.get(name, "")

def plot_explanation_waterfall(
    explanation: Dict[str, Any],
    patient_id: str = "Patient",
    output_path: str = "artifacts/sample_explanation.png"
) -> str:
    """
    Plots a clinical waterfall/attribution bar chart for the top contributing features.
    """
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    top_features = explanation["top_features"]
    
    names = [f["name"] for f in reversed(top_features)]
    contributions = [f["contribution"] for f in reversed(top_features)]
    colors = ["#ef4444" if c > 0 else "#10b981" for c in contributions] # red = increases risk, green = protective

    plt.figure(figsize=(8, 5))
    fig = plt.gcf()
    fig.patch.set_facecolor("#0f172a")
    ax = plt.gca()
    ax.set_facecolor("#1e293b")

    bars = ax.barh(names, contributions, color=colors, height=0.6)
    ax.axvline(x=0, color="#64748b", linestyle="--", alpha=0.7)

    ax.set_xlabel("Attribution to Sepsis Risk Score (Log-Odds Impact)", color="#f8fafc", fontsize=11)
    ax.set_title(
        f"Explainable AI: Key Factors for {patient_id} (Risk: {explanation['current_risk']*100:.1f}%)",
        color="#f8fafc",
        fontsize=12,
        pad=10
    )

    ax.tick_params(colors="#cbd5e1")
    for s in ax.spines.values():
        s.set_color("#475569")

    # Annotate contribution numbers and observed clinical values
    for bar, feat in zip(bars, reversed(top_features)):
        width = bar.get_width()
        val_str = f" ({feat['observed_value']} {feat['unit']})" if feat['observed_value'] is not None else ""
        offset = 0.005 if width >= 0 else -0.005
        ha = "left" if width >= 0 else "right"
        ax.text(
            width + offset,
            bar.get_y() + bar.get_height() / 2,
            f"{width:+.3f}{val_str}",
            ha=ha,
            va="center",
            color="#f8fafc",
            fontsize=9
        )

    plt.tight_layout()
    plt.savefig(output_path, dpi=180, facecolor=fig.get_facecolor(), edgecolor="none")
    plt.close()

    return output_path
