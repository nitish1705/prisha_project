import pytest
import numpy as np
import pandas as pd
import torch
from ml.src.windows import create_sliding_windows, SepsisWindowDataset, create_dataloaders
from ml.src.preprocessing import SepsisPreprocessor
from ml.src.dataset_loader import ALL_CLINICAL_FEATURES, TARGET_VARIABLE

@pytest.fixture
def dummy_patient_cohort():
    dfs = []
    for i in range(3):
        seq_len = 15 + i * 5 # 15, 20, 25 hours
        data = {col: np.random.randn(seq_len) for col in ALL_CLINICAL_FEATURES}
        data["patient_id"] = [f"p{i:05d}"] * seq_len
        # Introduce some Sepsis labels at the end
        data[TARGET_VARIABLE] = [0] * (seq_len - 2) + [1, 1]
        dfs.append(pd.DataFrame(data))
    return dfs

def test_create_sliding_windows_shapes():
    # 20 hours sequence, 80 features
    features = np.random.randn(20, 80).astype(np.float32)
    targets = np.random.randint(0, 2, size=(20,)).astype(np.float32)

    # With pre-padding (default)
    windows, labels, end_hours = create_sliding_windows(
        features, targets, window_size=12, stride=1, pad_early_hours=True
    )
    assert len(windows) == 20
    assert windows.shape == (20, 12, 80)
    assert labels.shape == (20,)
    assert end_hours[0] == 1
    assert end_hours[-1] == 20

    # Verify first window is zero-pre-padded (first 11 steps are zero, 12th is hour 1)
    assert np.all(windows[0, :11, :] == 0.0)
    np.testing.assert_array_equal(windows[0, 11, :], features[0, :])

    # Without pre-padding: 20 - 12 + 1 = 9 windows
    windows_no_pad, _, _ = create_sliding_windows(
        features, targets, window_size=12, stride=1, pad_early_hours=False
    )
    assert len(windows_no_pad) == 9
    assert windows_no_pad.shape == (9, 12, 80)

def test_sepsis_window_dataset_and_dataloader(dummy_patient_cohort):
    preprocessor = SepsisPreprocessor()
    preprocessor.fit(dummy_patient_cohort)

    # Missingness-aware dataset (input dimension = 80)
    dataset = SepsisWindowDataset(
        patient_dfs=dummy_patient_cohort,
        preprocessor=preprocessor,
        window_size=12,
        include_missingness_mask=True
    )
    assert len(dataset) == (15 + 20 + 25) # Total hours across 3 patients
    sample = dataset[0]
    
    assert "window" in sample
    assert "label" in sample
    assert "patient_id" in sample
    assert "end_hour" in sample
    assert sample["window"].shape == (12, 80)
    assert isinstance(sample["window"], torch.Tensor)

    # DataLoader collation
    loader = torch.utils.data.DataLoader(dataset, batch_size=16, shuffle=True)
    batch = next(iter(loader))
    assert batch["window"].shape == (16, 12, 80)
    assert batch["label"].shape == (16,)
    assert batch["window"].dtype == torch.float32

def test_ablation_window_dataset_shape(dummy_patient_cohort):
    preprocessor = SepsisPreprocessor()
    preprocessor.fit(dummy_patient_cohort)

    # Baseline ablation (without missingness mask, input dimension = 40)
    dataset_no_mask = SepsisWindowDataset(
        patient_dfs=dummy_patient_cohort,
        preprocessor=preprocessor,
        window_size=12,
        include_missingness_mask=False
    )
    sample = dataset_no_mask[0]
    assert sample["window"].shape == (12, 40)
