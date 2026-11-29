"""
Temporal window generation and PyTorch Dataset module for Sepsis prediction.
Implements sliding temporal windows (default 12 hours) with configurable padding,
stride, and PyTorch DataLoader integration.
"""

import os
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Union
import numpy as np
import pandas as pd
import torch
from torch.utils.data import Dataset, DataLoader

# Ensure project root is on sys.path for direct execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from ml.src.preprocessing import SepsisPreprocessor

def create_sliding_windows(
    features: np.ndarray,
    targets: np.ndarray,
    window_size: int = 12,
    stride: int = 1,
    pad_early_hours: bool = True
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Extracts sliding temporal sequences from a single patient's continuous feature matrix.
    
    Args:
        features: Array of shape (seq_len, num_features).
        targets: Array of shape (seq_len,) containing 0 or 1 labels.
        window_size: Sequence length in hours (default 12).
        stride: Step size between consecutive windows.
        pad_early_hours: If True, pre-pads early hours (t < window_size) with zeros
                         so prediction can begin at early ICU admission.
    
    Returns:
        Tuple of:
        - window_features: (num_windows, window_size, num_features)
        - window_targets: (num_windows,) binary label at the window forecast horizon
        - window_end_hours: (num_windows,) ICU hour corresponding to the prediction time
    """
    seq_len, num_features = features.shape
    windows = []
    labels = []
    end_hours = []

    if seq_len == 0:
        return (
            np.empty((0, window_size, num_features), dtype=np.float32),
            np.empty((0,), dtype=np.float32),
            np.empty((0,), dtype=np.int32)
        )

    if pad_early_hours:
        # Pre-pad early hours: for t from 1 to seq_len
        for t in range(1, seq_len + 1, stride):
            if t < window_size:
                # Need pre-padding of length (window_size - t)
                pad_len = window_size - t
                pad = np.zeros((pad_len, num_features), dtype=np.float32)
                sub_seq = features[:t, :]
                window = np.vstack([pad, sub_seq])
            else:
                window = features[t - window_size:t, :]

            label = targets[t - 1]
            windows.append(window)
            labels.append(label)
            end_hours.append(t)
    else:
        # Only windows with full history available
        for t in range(window_size, seq_len + 1, stride):
            window = features[t - window_size:t, :]
            label = targets[t - 1]
            windows.append(window)
            labels.append(label)
            end_hours.append(t)

    if not windows:
        return (
            np.empty((0, window_size, num_features), dtype=np.float32),
            np.empty((0,), dtype=np.float32),
            np.empty((0,), dtype=np.int32)
        )

    return (
        np.array(windows, dtype=np.float32),
        np.array(labels, dtype=np.float32),
        np.array(end_hours, dtype=np.int32)
    )

class SepsisWindowDataset(Dataset):
    """
    PyTorch Dataset yielding temporal windows across an ICU patient cohort.
    """
    def __init__(
        self,
        patient_dfs: List[pd.DataFrame],
        preprocessor: SepsisPreprocessor,
        window_size: int = 12,
        stride: int = 1,
        include_missingness_mask: bool = True,
        pad_early_hours: bool = True
    ):
        self.window_size = window_size
        self.include_missingness_mask = include_missingness_mask
        
        all_windows = []
        all_labels = []
        all_patient_ids = []
        all_end_hours = []

        for df in patient_dfs:
            if len(df) == 0:
                continue

            pid = df["patient_id"].iloc[0] if "patient_id" in df.columns else "unknown"
            features, targets, _ = preprocessor.transform_patient(
                df, include_missingness_mask=include_missingness_mask
            )
            
            w_feats, w_lbls, w_hours = create_sliding_windows(
                features=features,
                targets=targets,
                window_size=window_size,
                stride=stride,
                pad_early_hours=pad_early_hours
            )

            if len(w_feats) > 0:
                all_windows.append(w_feats)
                all_labels.append(w_lbls)
                all_end_hours.append(w_hours)
                all_patient_ids.extend([pid] * len(w_feats))

        if all_windows:
            self.X = np.vstack(all_windows)
            self.y = np.concatenate(all_labels)
            self.end_hours = np.concatenate(all_end_hours)
            self.patient_ids = all_patient_ids
        else:
            in_dim = preprocessor.num_features * 2 if include_missingness_mask else preprocessor.num_features
            self.X = np.empty((0, window_size, in_dim), dtype=np.float32)
            self.y = np.empty((0,), dtype=np.float32)
            self.end_hours = np.empty((0,), dtype=np.int32)
            self.patient_ids = []

    def __len__(self) -> int:
        return len(self.X)

    def __getitem__(self, idx: int) -> Dict[str, Union[torch.Tensor, str, int]]:
        return {
            "window": torch.tensor(self.X[idx], dtype=torch.float32),
            "label": torch.tensor(self.y[idx], dtype=torch.float32),
            "patient_id": self.patient_ids[idx],
            "end_hour": int(self.end_hours[idx])
        }

def create_dataloaders(
    train_dfs: List[pd.DataFrame],
    val_dfs: List[pd.DataFrame],
    test_dfs: List[pd.DataFrame],
    preprocessor: SepsisPreprocessor,
    window_size: int = 12,
    batch_size: int = 64,
    include_missingness_mask: bool = True,
    num_workers: int = 0
) -> Tuple[DataLoader, DataLoader, DataLoader, SepsisWindowDataset, SepsisWindowDataset, SepsisWindowDataset]:
    """
    Constructs PyTorch DataLoaders for train, validation, and test partitions.
    """
    train_dataset = SepsisWindowDataset(
        patient_dfs=train_dfs,
        preprocessor=preprocessor,
        window_size=window_size,
        stride=1,
        include_missingness_mask=include_missingness_mask,
        pad_early_hours=True
    )
    val_dataset = SepsisWindowDataset(
        patient_dfs=val_dfs,
        preprocessor=preprocessor,
        window_size=window_size,
        stride=1,
        include_missingness_mask=include_missingness_mask,
        pad_early_hours=True
    )
    test_dataset = SepsisWindowDataset(
        patient_dfs=test_dfs,
        preprocessor=preprocessor,
        window_size=window_size,
        stride=1,
        include_missingness_mask=include_missingness_mask,
        pad_early_hours=True
    )

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=num_workers)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=num_workers)
    test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False, num_workers=num_workers)

    return train_loader, val_loader, test_loader, train_dataset, val_dataset, test_dataset
