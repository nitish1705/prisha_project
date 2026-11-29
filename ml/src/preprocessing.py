"""
Missingness-aware preprocessing pipeline for PhysioNet 2019 Sepsis Challenge.
Implements:
1. Explicit binary observation indicator mask generation m_t in {0, 1}^D (1=observed, 0=missing)
2. Patient-level forward-fill temporal imputation
3. Training-set population median imputation (leakage-free)
4. Training-set z-score standardization
5. Missingness-aware dual concatenation [x_t, m_t] in R^(2D)
6. Preprocessor artifact serialization (preprocessor.pkl)
"""

import os
import sys
import joblib
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Union, Any
import numpy as np
import pandas as pd

# Ensure project root is on sys.path for direct execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from ml.src.dataset_loader import (
    ALL_CLINICAL_FEATURES,
    VITAL_SIGNS,
    LAB_VARIABLES,
    DEMOGRAPHIC_VARIABLES,
    TARGET_VARIABLE
)

class SepsisPreprocessor:
    """
    Stateful preprocessor for ICU time-series data that preserves missingness indicators
    and standardizes features without data leakage.
    """
    def __init__(self, feature_columns: Optional[List[str]] = None):
        self.feature_columns = feature_columns if feature_columns is not None else list(ALL_CLINICAL_FEATURES)
        self.num_features = len(self.feature_columns)
        
        # Learned training-set statistics (None until fit() is executed)
        self.impute_medians_: Dict[str, float] = {}
        self.means_: Dict[str, float] = {}
        self.stds_: Dict[str, float] = {}
        self.is_fitted: bool = False

    def fit(self, train_dfs: List[pd.DataFrame]) -> "SepsisPreprocessor":
        """
        Calculates population imputation medians and normalization parameters
        ONLY from the training cohort to strictly prevent data leakage.
        """
        if not train_dfs:
            raise ValueError("train_dfs cannot be empty.")

        # Concatenate training frames to compute cohort-level statistics
        combined_train = pd.concat([df[self.feature_columns] for df in train_dfs], ignore_index=True)
        
        for col in self.feature_columns:
            series = combined_train[col].dropna()
            if len(series) == 0:
                # If a column was never observed in training, default to 0.0
                median_val = 0.0
                mean_val = 0.0
                std_val = 1.0
            else:
                median_val = float(series.median())
                mean_val = float(series.mean())
                std_val = float(series.std())
                if std_val < 1e-6 or np.isnan(std_val):
                    std_val = 1.0  # Avoid division by zero for constant features

            self.impute_medians_[col] = median_val
            self.means_[col] = mean_val
            self.stds_[col] = std_val

        self.is_fitted = True
        return self

    def transform_patient(
        self,
        df: pd.DataFrame,
        include_missingness_mask: bool = True
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Transforms a single patient's time series:
        1. Extracts binary observation indicator mask (1 if observed, 0 if missing).
        2. Applies patient-level forward-fill.
        3. Imputes remaining NaNs with training medians.
        4. Standardizes values using training statistics.
        5. Optionally concatenates [scaled_values, missingness_mask].
        
        Returns:
            Tuple of (features_array, target_array, raw_unimputed_values)
            - features_array shape: (seq_len, 2*D) if include_missingness_mask else (seq_len, D)
            - target_array shape: (seq_len,)
            - raw_unimputed_values: (seq_len, D)
        """
        if not self.is_fitted:
            raise RuntimeError("Preprocessor must be fit on training data before calling transform.")

        seq_len = len(df)
        feature_df = df[self.feature_columns].apply(pd.to_numeric, errors="coerce")
        raw_vals = feature_df.values.astype(np.float32)
        
        # Step 1: Generate binary observation indicator mask (1 = observed, 0 = missing)
        missing_mask = (~np.isnan(raw_vals)).astype(np.float32)

        # Step 2: Patient-level forward-fill
        imputed_df = feature_df.ffill()

        # Step 3: Impute remaining leading NaNs using training-set medians
        imputed_df = imputed_df.fillna(value=self.impute_medians_)

        # Step 4: Standardization (Z-score)
        scaled_vals = np.zeros((seq_len, self.num_features), dtype=np.float32)
        for i, col in enumerate(self.feature_columns):
            mean_val = self.means_[col]
            std_val = self.stds_[col]
            scaled_vals[:, i] = (imputed_df[col].values - mean_val) / std_val

        # Step 5: Feature concatenation
        if include_missingness_mask:
            # Dual input vector: [scaled_x_t, missingness_m_t] in R^(2*D)
            features = np.concatenate([scaled_vals, missing_mask], axis=1).astype(np.float32)
        else:
            # Baseline input without mask in R^(D)
            features = scaled_vals.astype(np.float32)

        # Target label
        if TARGET_VARIABLE in df.columns:
            targets = df[TARGET_VARIABLE].values.astype(np.float32)
        else:
            targets = np.zeros(seq_len, dtype=np.float32)

        return features, targets, raw_vals

    def save(self, filepath: Union[str, Path]) -> None:
        """Serializes the fitted preprocessor state cleanly."""
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        state = {
            "feature_columns": self.feature_columns,
            "num_features": self.num_features,
            "impute_medians_": self.impute_medians_,
            "means_": self.means_,
            "stds_": self.stds_,
            "is_fitted": self.is_fitted
        }
        joblib.dump(state, filepath)

    @classmethod
    def load(cls, filepath: Union[str, Path]) -> "SepsisPreprocessor":
        """Loads a fitted preprocessor artifact."""
        if not os.path.isfile(filepath):
            raise FileNotFoundError(f"Preprocessor artifact not found at: {filepath}")
        data = joblib.load(filepath)
        if isinstance(data, dict):
            inst = cls(feature_columns=data["feature_columns"])
            inst.num_features = data["num_features"]
            inst.impute_medians_ = data["impute_medians_"]
            inst.means_ = data["means_"]
            inst.stds_ = data["stds_"]
            inst.is_fitted = data["is_fitted"]
            return inst
        return data

def split_patient_cohorts(
    patient_files: List[str],
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    test_ratio: float = 0.15,
    seed: int = 42
) -> Tuple[List[str], List[str], List[str]]:
    """
    Partitions patient files strictly at the patient level to prevent patient leakage.
    """
    total_ratio = train_ratio + val_ratio + test_ratio
    if not np.isclose(total_ratio, 1.0):
        raise ValueError(f"Split ratios must sum to 1.0, got {total_ratio}")

    rng = np.random.default_rng(seed)
    shuffled_files = list(patient_files)
    rng.shuffle(shuffled_files)

    n_total = len(shuffled_files)
    n_train = int(n_total * train_ratio)
    n_val = int(n_total * val_ratio)

    train_files = sorted(shuffled_files[:n_train])
    val_files = sorted(shuffled_files[n_train:n_train + n_val])
    test_files = sorted(shuffled_files[n_train + n_val:])

    # Strict assertion: no patient file overlap
    train_set = set(train_files)
    val_set = set(val_files)
    test_set = set(test_files)
    
    assert len(train_set.intersection(val_set)) == 0, "Patient leakage between train and val sets!"
    assert len(train_set.intersection(test_set)) == 0, "Patient leakage between train and test sets!"
    assert len(val_set.intersection(test_set)) == 0, "Patient leakage between val and test sets!"

    return train_files, val_files, test_files

def build_and_save_preprocessor(
    max_patients: int = 500,
    raw_dir: str = "/Users/prishakerinmercyd/Downloads/archive-3",
    output_path: str = "artifacts/preprocessor.pkl"
) -> SepsisPreprocessor:
    """
    Fits preprocessor strictly on the training partition of the patient cohort
    and persists the preprocessor artifact.
    """
    from ml.src.dataset_loader import list_patient_files, load_patient_psv

    all_files = list_patient_files(root_dir=raw_dir, cohort="all", max_patients=max_patients)
    train_files, val_files, test_files = split_patient_cohorts(all_files, train_ratio=0.70, val_ratio=0.15, test_ratio=0.15)
    
    print(f"Fitting SepsisPreprocessor on {len(train_files)} training patient records...")
    train_dfs = [load_patient_psv(fp) for fp in train_files]

    preprocessor = SepsisPreprocessor()
    preprocessor.fit(train_dfs)
    
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    preprocessor.save(output_path)
    print(f"✓ Saved preprocessor artifact to {output_path}")
    return preprocessor

if __name__ == "__main__":
    build_and_save_preprocessor(max_patients=500)
