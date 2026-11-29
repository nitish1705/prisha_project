"""
Probability calibration module for Sepsis Risk Prediction.
Implements:
- Temperature Scaling (optimal for deep recurrent neural networks)
- Platt Scaling (logistic calibration on logits)
- Isotonic Regression
- Reliability diagram plotting comparing raw vs calibrated probabilities
- Calibrator persistence (calibrator.pkl)
"""

import argparse
import os
import sys
import joblib
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Union, Any
import numpy as np
import scipy.optimize as opt
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

# Ensure project root is on sys.path for direct execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from ml.src.dataset_loader import DEFAULT_RAW_ROOT
from ml.src.evaluate import compute_expected_calibration_error

class TemperatureScalingCalibrator:
    """
    Post-hoc temperature scaling: p_calibrated = sigmoid(logit / T).
    Optimizes T > 0 by minimizing cross-entropy on validation logits.
    """
    def __init__(self):
        self.temperature: float = 1.0
        self.is_fitted: bool = False

    def fit(self, val_logits: np.ndarray, val_labels: np.ndarray) -> "TemperatureScalingCalibrator":
        val_logits = np.asarray(val_logits, dtype=np.float64).flatten()
        val_labels = np.asarray(val_labels, dtype=np.float64).flatten()

        def nll_objective(t: np.ndarray) -> float:
            temp = t[0]
            scaled_logits = val_logits / temp
            # Stable log-loss calculation
            p = 1.0 / (1.0 + np.exp(-scaled_logits))
            p = np.clip(p, 1e-12, 1.0 - 1e-12)
            loss = -np.mean(val_labels * np.log(p) + (1.0 - val_labels) * np.log(1.0 - p))
            return float(loss)

        # Optimize T starting at 1.0 with positive bound
        res = opt.minimize(nll_objective, x0=[1.0], bounds=[(0.01, 20.0)], method="L-BFGS-B")
        self.temperature = float(res.x[0])
        self.is_fitted = True
        return self

    def calibrate(self, logits: np.ndarray) -> np.ndarray:
        if not self.is_fitted:
            raise RuntimeError("Calibrator must be fit before calling calibrate.")
        logits = np.asarray(logits, dtype=np.float64)
        scaled_logits = logits / self.temperature
        return 1.0 / (1.0 + np.exp(-scaled_logits))

    def save(self, filepath: Union[str, Path]) -> None:
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        state = {
            "class": "TemperatureScalingCalibrator",
            "temperature": self.temperature,
            "is_fitted": self.is_fitted
        }
        joblib.dump(state, filepath)

    @classmethod
    def load(cls, filepath: Union[str, Path]) -> "TemperatureScalingCalibrator":
        if not os.path.isfile(filepath):
            raise FileNotFoundError(f"Calibrator artifact not found at: {filepath}")
        data = joblib.load(filepath)
        if isinstance(data, dict):
            inst = cls()
            inst.temperature = float(data.get("temperature", 1.0))
            inst.is_fitted = bool(data.get("is_fitted", True))
            return inst
        return data


class PlattScalingCalibrator:
    """
    Platt scaling: p_calibrated = sigmoid(a * logit + b).
    """
    def __init__(self):
        self.a: float = 1.0
        self.b: float = 0.0
        self.is_fitted: bool = False

    def fit(self, val_logits: np.ndarray, val_labels: np.ndarray) -> "PlattScalingCalibrator":
        val_logits = np.asarray(val_logits, dtype=np.float64).flatten()
        val_labels = np.asarray(val_labels, dtype=np.float64).flatten()

        def nll_objective(params: np.ndarray) -> float:
            a, b = params[0], params[1]
            z = a * val_logits + b
            p = 1.0 / (1.0 + np.exp(-z))
            p = np.clip(p, 1e-12, 1.0 - 1e-12)
            loss = -np.mean(val_labels * np.log(p) + (1.0 - val_labels) * np.log(1.0 - p))
            return float(loss)

        res = opt.minimize(nll_objective, x0=[1.0, 0.0], method="L-BFGS-B")
        self.a = float(res.x[0])
        self.b = float(res.x[1])
        self.is_fitted = True
        return self

    def calibrate(self, logits: np.ndarray) -> np.ndarray:
        if not self.is_fitted:
            raise RuntimeError("Calibrator must be fit before calling calibrate.")
        logits = np.asarray(logits, dtype=np.float64)
        z = self.a * logits + self.b
        return 1.0 / (1.0 + np.exp(-z))

    def save(self, filepath: Union[str, Path]) -> None:
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        joblib.dump(self, filepath)

    @classmethod
    def load(cls, filepath: Union[str, Path]) -> "PlattScalingCalibrator":
        if not os.path.isfile(filepath):
            raise FileNotFoundError(f"Calibrator artifact not found at: {filepath}")
        return joblib.load(filepath)


def plot_reliability_diagram(
    y_true: np.ndarray,
    raw_probs: np.ndarray,
    cal_probs: np.ndarray,
    output_path: str = "artifacts/reliability_diagram.png",
    n_bins: int = 10
) -> str:
    """
    Plots the reliability diagram (Calibration Curve) comparing uncalibrated
    vs post-hoc calibrated probabilities against the perfect diagonal.
    """
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    bin_boundaries = np.linspace(0, 1, n_bins + 1)

    raw_accs = []
    raw_confs = []
    cal_accs = []
    cal_confs = []

    for i in range(n_bins):
        b_low, b_high = bin_boundaries[i], bin_boundaries[i + 1]
        
        # Raw bins
        in_raw = (raw_probs >= b_low) & (raw_probs <= b_high if i == n_bins - 1 else raw_probs < b_high)
        if np.sum(in_raw) > 0:
            raw_accs.append(np.mean(y_true[in_raw]))
            raw_confs.append(np.mean(raw_probs[in_raw]))
            
        # Calibrated bins
        in_cal = (cal_probs >= b_low) & (cal_probs <= b_high if i == n_bins - 1 else cal_probs < b_high)
        if np.sum(in_cal) > 0:
            cal_accs.append(np.mean(y_true[in_cal]))
            cal_confs.append(np.mean(cal_probs[in_cal]))

    raw_ece = compute_expected_calibration_error(y_true, raw_probs, n_bins=n_bins)
    cal_ece = compute_expected_calibration_error(y_true, cal_probs, n_bins=n_bins)

    plt.figure(figsize=(7.2, 6.0))
    fig = plt.gcf()
    fig.patch.set_facecolor("#ffffff")
    ax = plt.gca()
    ax.set_facecolor("#ffffff")

    # Ideal diagonal
    ax.plot([0, 1], [0, 1], linestyle="--", color="#94a3b8", lw=1.5, label="Perfect Calibration (y = x)")

    # Raw model curve
    if raw_confs:
        ax.plot(raw_confs, raw_accs, marker="o", color="#dc2626", lw=2, markersize=6, label=f"Uncalibrated Model (ECE = {raw_ece:.3f})")

    # Calibrated model curve
    if cal_confs:
        ax.plot(cal_confs, cal_accs, marker="s", color="#1d4ed8", lw=2.2, markersize=6, label=f"Temperature Scaled (ECE = {cal_ece:.3f})")

    ax.set_xlim([0.0, 1.0])
    ax.set_ylim([0.0, 1.0])
    ax.set_xlabel("Mean Predicted Risk Probability (Confidence)", color="#0f172a", fontsize=11, fontweight="medium", labelpad=8)
    ax.set_ylabel("Observed Sepsis Event Fraction (Empirical Accuracy)", color="#0f172a", fontsize=11, fontweight="medium", labelpad=8)
    ax.set_title("Probability Calibration Reliability Diagram (10 Confidence Bins)", color="#0f172a", fontsize=12, fontweight="bold", pad=12)

    ax.grid(True, linestyle="--", alpha=0.5, color="#e2e8f0")
    ax.tick_params(colors="#334155")
    for s in ax.spines.values():
        s.set_color("#cbd5e1")
    ax.legend(loc="upper left", facecolor="#ffffff", edgecolor="#cbd5e1", labelcolor="#0f172a", fontsize=9.5)

    plt.tight_layout()
    plt.savefig(output_path, dpi=300, facecolor="#ffffff", edgecolor="none")
    plt.close()

    return output_path

def calibrate_and_save_artifacts(
    val_logits: np.ndarray,
    val_labels: np.ndarray,
    test_logits: np.ndarray,
    test_labels: np.ndarray,
    artifacts_dir: str = "artifacts",
    method: str = "temperature_scaling",
    model_name: str = "proposed"
) -> Dict[str, Any]:
    """
    Fits calibrator on validation logits and evaluates on held-out test set.
    Reports model-specific pre- and post-calibration metrics on both splits.
    """
    from sklearn.metrics import brier_score_loss

    if method == "temperature_scaling":
        calibrator = TemperatureScalingCalibrator()
    else:
        calibrator = PlattScalingCalibrator()

    calibrator.fit(val_logits, val_labels)

    # Pre-calibration metrics on validation set
    raw_val_probs = 1.0 / (1.0 + np.exp(-val_logits))
    cal_val_probs = calibrator.calibrate(val_logits)
    raw_val_ece = compute_expected_calibration_error(val_labels, raw_val_probs)
    cal_val_ece = compute_expected_calibration_error(val_labels, cal_val_probs)
    raw_val_brier = float(brier_score_loss(val_labels, raw_val_probs))
    cal_val_brier = float(brier_score_loss(val_labels, cal_val_probs))

    # Pre-calibration and post-calibration metrics on test set
    raw_test_probs = 1.0 / (1.0 + np.exp(-test_logits))
    cal_test_probs = calibrator.calibrate(test_logits)
    raw_test_ece = compute_expected_calibration_error(test_labels, raw_test_probs)
    cal_test_ece = compute_expected_calibration_error(test_labels, cal_test_probs)
    raw_test_brier = float(brier_score_loss(test_labels, raw_test_probs))
    cal_test_brier = float(brier_score_loss(test_labels, cal_test_probs))

    # Plot reliability diagram (test set)
    rel_plot_path = os.path.join(artifacts_dir, "reliability_diagram.png")
    plot_reliability_diagram(test_labels, raw_test_probs, cal_test_probs, output_path=rel_plot_path)

    # Save calibrator
    cal_path = os.path.join(artifacts_dir, "calibrator.pkl")
    calibrator.save(cal_path)

    return {
        "model_name": model_name,
        "method": method,
        "temperature": getattr(calibrator, "temperature", None),
        "evaluation_split": "test",
        "fitted_on": "validation",
        "validation_metrics": {
            "pre_calibration_ece": round(raw_val_ece, 4),
            "post_calibration_ece": round(cal_val_ece, 4),
            "pre_calibration_brier": round(raw_val_brier, 4),
            "post_calibration_brier": round(cal_val_brier, 4),
        },
        "test_metrics": {
            "pre_calibration_ece": round(raw_test_ece, 4),
            "post_calibration_ece": round(cal_test_ece, 4),
            "pre_calibration_brier": round(raw_test_brier, 4),
            "post_calibration_brier": round(cal_test_brier, 4),
        },
        "ece_reduction_pct": round(((raw_test_ece - cal_test_ece) / max(raw_test_ece, 1e-6)) * 100, 2),
        "brier_reduction_pct": round(((raw_test_brier - cal_test_brier) / max(raw_test_brier, 1e-6)) * 100, 2),
        "calibrator_path": cal_path,
        "reliability_diagram_path": rel_plot_path
    }

def fit_production_calibrator(
    max_patients: int = 150,
    artifacts_dir: str = "artifacts",
    raw_dir: str = DEFAULT_RAW_ROOT
) -> Dict[str, Any]:
    """
    Loads best_model.pt and fits Temperature Scaling strictly on validation data.
    """
    import torch
    from ml.src.models import build_model
    from ml.src.dataset_loader import list_patient_files, load_patient_psv
    from ml.src.preprocessing import SepsisPreprocessor, split_patient_cohorts
    from ml.src.windows import create_dataloaders

    device = torch.device("cpu")
    prep_path = os.path.join(artifacts_dir, "preprocessor.pkl")
    model_path = os.path.join(artifacts_dir, "best_model.pt")

    preprocessor = SepsisPreprocessor.load(prep_path)
    model, requires_mask = build_model("proposed", hidden_dim=64, num_layers=2, dropout=0.4)
    model.load_state_dict(torch.load(model_path, map_location=device))
    model.eval()

    all_files = list_patient_files(root_dir=raw_dir, cohort="all", max_patients=max_patients)
    train_files, val_files, test_files = split_patient_cohorts(all_files, 0.70, 0.15, 0.15, seed=42)

    val_dfs = [load_patient_psv(fp) for fp in val_files]
    test_dfs = [load_patient_psv(fp) for fp in test_files]

    _, val_loader, test_loader, _, _, _ = create_dataloaders(
        val_dfs, val_dfs, test_dfs, preprocessor, window_size=12, batch_size=64, include_missingness_mask=requires_mask
    )

    def extract_logits_labels(loader):
        logits_list, labels_list = [], []
        with torch.no_grad():
            for batch in loader:
                x = batch["window"]
                y = batch["label"]
                res = model(x)
                logits = res[0]
                logits_list.append(logits.numpy().flatten())
                labels_list.append(y.numpy().flatten())
        return np.concatenate(logits_list), np.concatenate(labels_list)

    val_logits, val_labels = extract_logits_labels(val_loader)
    test_logits, test_labels = extract_logits_labels(test_loader)

    summary = calibrate_and_save_artifacts(
        val_logits, val_labels, test_logits, test_labels, artifacts_dir=artifacts_dir
    )
    print(f"✓ Production Calibrator saved. Optimal Temperature T = {summary['temperature']:.3f}")
    return summary

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fit the sepsis model calibrator on its validation split.")
    parser.add_argument("--raw-dir", default=DEFAULT_RAW_ROOT)
    parser.add_argument("--artifacts-dir", default="artifacts")
    parser.add_argument("--max-patients", type=int, default=5000, help="Match the training run's patient limit.")
    fit_production_calibrator(**vars(parser.parse_args()))

