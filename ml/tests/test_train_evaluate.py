import os
import pytest
import numpy as np
import torch
from torch.utils.data import TensorDataset, DataLoader
from ml.src.evaluate import (
    compute_expected_calibration_error,
    find_optimal_threshold,
    evaluate_predictions
)
from ml.src.models import build_model
from ml.src.train import SepsisTrainer

def test_calibration_error_calculation():
    y_true = np.array([0, 0, 0, 0, 1, 1, 1, 1])
    # Perfectly calibrated probabilities
    y_prob_perfect = np.array([0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 1.0])
    ece_perfect = compute_expected_calibration_error(y_true, y_prob_perfect)
    assert np.isclose(ece_perfect, 0.0, atol=1e-3)

    # Poorly calibrated probabilities
    y_prob_poor = np.array([0.9, 0.8, 0.85, 0.95, 0.1, 0.05, 0.2, 0.15])
    ece_poor = compute_expected_calibration_error(y_true, y_prob_poor)
    assert ece_poor > 0.4

def test_evaluate_predictions_dictionary():
    y_true = np.array([0] * 90 + [1] * 10) # 10% positive
    rng = np.random.default_rng(42)
    # Model gives higher score to positives
    y_prob = np.concatenate([rng.uniform(0.05, 0.4, size=90), rng.uniform(0.6, 0.95, size=10)])

    res = evaluate_predictions(y_true, y_prob)
    assert 0.0 <= res["auroc"] <= 1.0
    assert 0.0 <= res["auprc"] <= 1.0
    assert 0.0 <= res["brier_score"] <= 1.0
    assert 0.0 <= res["ece"] <= 1.0
    assert "confusion_matrix" in res
    assert res["confusion_matrix"]["true_positives"] > 0

def test_trainer_fit_and_checkpoint(tmp_path):
    # Dummy data
    B, T, D = 16, 12, 80
    x_train = torch.randn(B, T, D)
    y_train = torch.randint(0, 2, size=(B,)).float()

    class DictDataset(torch.utils.data.Dataset):
        def __init__(self, x, y):
            self.x, self.y = x, y
        def __len__(self): return len(self.x)
        def __getitem__(self, idx): return {"window": self.x[idx], "label": self.y[idx]}

    train_loader = DataLoader(DictDataset(x_train, y_train), batch_size=8, shuffle=True)
    val_loader = DataLoader(DictDataset(x_train, y_train), batch_size=8, shuffle=False)

    model, _ = build_model("proposed", hidden_dim=16, num_layers=1)
    trainer = SepsisTrainer(model, device=torch.device("cpu"), pos_weight=5.0, lr=1e-2)

    ckpt_path = str(tmp_path / "test_checkpoint.pt")
    history = trainer.fit(train_loader, val_loader, max_epochs=2, patience=2, checkpoint_path=ckpt_path)

    assert history["epochs_completed"] == 2
    assert os.path.exists(ckpt_path), "Model checkpoint was not saved."
