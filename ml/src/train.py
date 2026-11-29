"""
Training pipeline and ablation experiment runner for early sepsis prediction.
Implements:
- Weighted BCE loss (handling class imbalance via pos_weight)
- AdamW optimizer & ReduceLROnPlateau scheduling
- Early stopping & model checkpointing (best_model.pt)
- Ablation study execution across all 5 models
"""

import argparse
import os
import sys
import json
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader

# Ensure project root is on sys.path for direct execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from ml.src.models import build_model, MODEL_REGISTRY
from ml.src.evaluate import evaluate_predictions, plot_roc_and_pr_curves, find_optimal_threshold
from ml.src.dataset_loader import list_patient_files, load_patient_psv, DEFAULT_RAW_ROOT
from ml.src.preprocessing import SepsisPreprocessor, split_patient_cohorts
from ml.src.windows import create_dataloaders

def get_compute_device() -> torch.device:
    """Returns Apple Silicon MPS acceleration if available, otherwise CPU."""
    if torch.backends.mps.is_available():
        return torch.device("mps")
    elif torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")

class SepsisTrainer:
    """
    Manages model optimization, validation monitoring, and checkpoint persistence.
    """
    def __init__(
        self,
        model: nn.Module,
        device: Optional[torch.device] = None,
        pos_weight: float = 10.0,
        lr: float = 1e-3,
        weight_decay: float = 1e-4
    ):
        self.device = device or get_compute_device()
        self.model = model.to(self.device)
        self.pos_weight = pos_weight
        
        # Weighted loss to counter class imbalance
        weight_tensor = torch.tensor([pos_weight], dtype=torch.float32).to(self.device)
        self.criterion = nn.BCEWithLogitsLoss(pos_weight=weight_tensor)
        
        self.optimizer = torch.optim.AdamW(self.model.parameters(), lr=lr, weight_decay=weight_decay)
        self.scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
            self.optimizer, mode="min", factor=0.5, patience=2
        )

    def train_epoch(self, train_loader: DataLoader) -> float:
        self.model.train()
        total_loss = 0.0
        n_batches = 0

        for batch in train_loader:
            x = batch["window"].to(self.device)
            y = batch["label"].to(self.device).unsqueeze(-1) # (B, 1)

            self.optimizer.zero_grad()
            res = self.model(x)
            logits = res[0] # first element is logits

            loss = self.criterion(logits, y)
            loss.backward()
            
            # Gradient clipping to stabilize recurrent gradients
            torch.nn.utils.clip_grad_norm_(self.model.parameters(), max_norm=5.0)
            self.optimizer.step()

            total_loss += float(loss.item())
            n_batches += 1

        return total_loss / max(n_batches, 1)

    def evaluate(self, data_loader: DataLoader) -> Tuple[float, np.ndarray, np.ndarray]:
        self.model.eval()
        total_loss = 0.0
        n_batches = 0
        all_probs = []
        all_labels = []

        with torch.no_grad():
            for batch in data_loader:
                x = batch["window"].to(self.device)
                y = batch["label"].to(self.device).unsqueeze(-1)

                res = self.model(x)
                logits = res[0]
                probs = res[1]

                loss = self.criterion(logits, y)
                total_loss += float(loss.item())
                n_batches += 1

                all_probs.append(probs.cpu().numpy().flatten())
                all_labels.append(y.cpu().numpy().flatten())

        val_loss = total_loss / max(n_batches, 1)
        y_prob = np.concatenate(all_probs) if all_probs else np.array([])
        y_true = np.concatenate(all_labels) if all_labels else np.array([])
        return val_loss, y_true, y_prob

    def fit(
        self,
        train_loader: DataLoader,
        val_loader: DataLoader,
        max_epochs: int = 15,
        patience: int = 4,
        checkpoint_path: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Runs full training loop with early stopping and best checkpoint persistence.
        """
        best_val_loss = float("inf")
        patience_counter = 0
        best_metrics = {}
        history = []

        for epoch in range(1, max_epochs + 1):
            train_loss = self.train_epoch(train_loader)
            val_loss, y_true_val, y_prob_val = self.evaluate(val_loader)
            self.scheduler.step(val_loss)

            val_eval = evaluate_predictions(y_true_val, y_prob_val)
            history.append({
                "epoch": epoch,
                "train_loss": round(train_loss, 4),
                "val_loss": round(val_loss, 4),
                "val_auroc": val_eval["auroc"],
                "val_auprc": val_eval["auprc"]
            })

            # Checkpoint on validation improvement
            if val_loss < best_val_loss:
                best_val_loss = val_loss
                patience_counter = 0
                best_metrics = val_eval
                
                if checkpoint_path:
                    os.makedirs(os.path.dirname(checkpoint_path), exist_ok=True)
                    torch.save(self.model.state_dict(), checkpoint_path)
            else:
                patience_counter += 1
                if patience_counter >= patience:
                    break

        return {
            "best_val_loss": round(best_val_loss, 4),
            "best_metrics": best_metrics,
            "epochs_completed": len(history),
            "history": history
        }

def run_ablation_experiments(
    max_patients: int = 500,
    max_epochs: int = 40,
    batch_size: int = 32,
    patience: int = 8,
    artifacts_dir: str = "artifacts",
    raw_dir: str = DEFAULT_RAW_ROOT
) -> Dict[str, Any]:
    """
    Trains and evaluates all 5 controlled ablation models with validation-based
    threshold selection and patient-level clustered bootstrap CIs.
    - Baseline A: Imputation -> LSTM
    - Baseline B: Imputation -> GRU
    - Baseline C: Imputation -> Hybrid LSTM-GRU
    - Baseline D: Imputation + Mask -> LSTM
    - Proposed:   Imputation + Mask -> Hybrid LSTM-GRU
    """
    os.makedirs(artifacts_dir, exist_ok=True)
    device = get_compute_device()
    print(f"Executing ablation study on device: {device}")
    print(f"Training config: max_epochs={max_epochs}, patience={patience}, max_patients={max_patients}")

    # 1. Prepare data splits
    all_files = list_patient_files(root_dir=raw_dir, cohort="all", max_patients=max_patients)
    train_files, val_files, test_files = split_patient_cohorts(all_files, 0.70, 0.15, 0.15, seed=42)

    train_dfs = [load_patient_psv(fp) for fp in train_files]
    val_dfs = [load_patient_psv(fp) for fp in val_files]
    test_dfs = [load_patient_psv(fp) for fp in test_files]

    # Log cohort statistics
    n_train_patients = len(train_dfs)
    n_val_patients = len(val_dfs)
    n_test_patients = len(test_dfs)
    n_train_pos = sum(1 for df in train_dfs if df["SepsisLabel"].sum() > 0)
    n_val_pos = sum(1 for df in val_dfs if df["SepsisLabel"].sum() > 0)
    n_test_pos = sum(1 for df in test_dfs if df["SepsisLabel"].sum() > 0)
    print(f"Cohort: train={n_train_patients} ({n_train_pos} pos), "
          f"val={n_val_patients} ({n_val_pos} pos), "
          f"test={n_test_patients} ({n_test_pos} pos)")

    # Preprocessor fitted strictly on training data
    preprocessor = SepsisPreprocessor()
    preprocessor.fit(train_dfs)
    preprocessor.save(os.path.join(artifacts_dir, "preprocessor.pkl"))

    # Estimate class weight from training cohort
    total_tr_hours = sum(len(df) for df in train_dfs)
    pos_tr_hours = sum(int(df["SepsisLabel"].sum()) for df in train_dfs)
    calculated_pos_weight = (total_tr_hours - pos_tr_hours) / max(pos_tr_hours, 1)
    pos_weight = min(max(float(calculated_pos_weight), 5.0), 25.0)

    # Cache DataLoaders: with mask and without mask
    loaders_with_mask = create_dataloaders(
        train_dfs, val_dfs, test_dfs, preprocessor, window_size=12, batch_size=batch_size, include_missingness_mask=True
    )
    loaders_without_mask = create_dataloaders(
        train_dfs, val_dfs, test_dfs, preprocessor, window_size=12, batch_size=batch_size, include_missingness_mask=False
    )

    models_to_run = ["baseline_a", "baseline_b", "baseline_c", "baseline_d", "proposed"]
    ablation_results = {}
    test_curves_data = {}

    for model_key in models_to_run:
        print(f"\n--- Training {MODEL_REGISTRY[model_key]['description']} ---")
        model, requires_mask = build_model(model_key, hidden_dim=64, num_layers=2, dropout=0.4)

        if requires_mask:
            tr_loader, v_loader, te_loader, _, val_ds, test_ds = loaders_with_mask
        else:
            tr_loader, v_loader, te_loader, _, val_ds, test_ds = loaders_without_mask

        trainer = SepsisTrainer(model, device=device, pos_weight=pos_weight, lr=3e-4)
        ckpt_path = os.path.join(artifacts_dir, f"{model_key}_checkpoint.pt")

        train_summary = trainer.fit(
            tr_loader, v_loader, max_epochs=max_epochs, patience=patience, checkpoint_path=ckpt_path
        )

        # Load best checkpoint for evaluation
        if os.path.exists(ckpt_path):
            model.load_state_dict(torch.load(ckpt_path, map_location=device))

        # Select threshold on VALIDATION data (not test)
        _, y_true_val, y_prob_val = trainer.evaluate(v_loader)
        val_threshold, val_f1 = find_optimal_threshold(y_true_val, y_prob_val)
        print(f"  Validation threshold: {val_threshold:.4f} (F1={val_f1:.4f})")

        # Apply validation-selected threshold to test data (no leakage)
        _, y_true_test, y_prob_test = trainer.evaluate(te_loader)
        test_patient_ids = np.array(test_ds.patient_ids) if hasattr(test_ds, 'patient_ids') else None
        test_eval = evaluate_predictions(
            y_true_test, y_prob_test,
            threshold=val_threshold,
            patient_ids=test_patient_ids
        )

        ablation_results[model_key] = {
            "name": model_key,
            "description": MODEL_REGISTRY[model_key]["description"],
            "requires_missingness_mask": requires_mask,
            "test_metrics": test_eval,
            "val_threshold": round(val_threshold, 4),
            "val_f1_at_threshold": round(val_f1, 4),
            "epochs_trained": train_summary["epochs_completed"],
            "best_val_loss": train_summary["best_val_loss"],
            "training_history": train_summary["history"]
        }

        label_name = MODEL_REGISTRY[model_key]["description"].split(":")[0]
        test_curves_data[label_name] = (y_true_test, y_prob_test)

    # Save proposed model as the primary best_model.pt
    proposed_ckpt = os.path.join(artifacts_dir, "proposed_checkpoint.pt")
    final_best_path = os.path.join(artifacts_dir, "best_model.pt")
    if os.path.exists(proposed_ckpt):
        import shutil
        shutil.copyfile(proposed_ckpt, final_best_path)

    # Save comparison table
    comparison_file = os.path.join(artifacts_dir, "ablation_comparison.json")
    with open(comparison_file, "w") as f:
        json.dump(ablation_results, f, indent=2)

    # Generate ROC and PR curves
    plot_roc_and_pr_curves(test_curves_data, artifacts_dir=artifacts_dir)

    # Save dataset statistics
    dataset_stats = {
        "total_patients": len(all_files),
        "train_patients": n_train_patients,
        "val_patients": n_val_patients,
        "test_patients": n_test_patients,
        "train_positive_patients": n_train_pos,
        "val_positive_patients": n_val_pos,
        "test_positive_patients": n_test_pos,
        "max_epochs": max_epochs,
        "early_stopping_patience": patience,
        "pos_weight": round(pos_weight, 2)
    }
    with open(os.path.join(artifacts_dir, "training_statistics.json"), "w") as f:
        json.dump(dataset_stats, f, indent=2)

    print(f"\n Ablation study complete. Results saved to {comparison_file}")
    return ablation_results

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train and evaluate the five sepsis models.")
    parser.add_argument("--raw-dir", default=DEFAULT_RAW_ROOT)
    parser.add_argument("--artifacts-dir", default="artifacts")
    parser.add_argument("--max-patients", type=int, default=5000, help="Use 0 for both complete cohorts.")
    parser.add_argument("--max-epochs", type=int, default=40)
    parser.add_argument("--patience", type=int, default=8)
    run_ablation_experiments(**vars(parser.parse_args()))
