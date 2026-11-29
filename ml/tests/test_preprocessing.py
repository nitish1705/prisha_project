import os
import pytest
import numpy as np
import pandas as pd
from ml.src.preprocessing import SepsisPreprocessor, split_patient_cohorts
from ml.src.dataset_loader import ALL_CLINICAL_FEATURES, TARGET_VARIABLE

@pytest.fixture
def mock_patients():
    # Patient 1: 5 hours, some NaNs
    data1 = {col: [np.nan] * 5 for col in ALL_CLINICAL_FEATURES}
    data1["HR"] = [80.0, np.nan, np.nan, 95.0, 100.0]
    data1["Temp"] = [np.nan, 37.0, np.nan, np.nan, 38.5]
    data1[TARGET_VARIABLE] = [0, 0, 0, 0, 1]
    df1 = pd.DataFrame(data1)

    # Patient 2: 4 hours
    data2 = {col: [np.nan] * 4 for col in ALL_CLINICAL_FEATURES}
    data2["HR"] = [70.0, 72.0, 75.0, 78.0]
    data2["Temp"] = [36.5, 36.8, 37.0, 37.2]
    data2[TARGET_VARIABLE] = [0, 0, 0, 0]
    df2 = pd.DataFrame(data2)

    return [df1, df2]

def test_preprocessor_fit_and_statistics(mock_patients):
    preprocessor = SepsisPreprocessor()
    assert not preprocessor.is_fitted
    
    preprocessor.fit(mock_patients)
    assert preprocessor.is_fitted
    assert len(preprocessor.means_) == 40
    assert len(preprocessor.stds_) == 40
    assert len(preprocessor.impute_medians_) == 40

    # Verify that HR statistics are computed
    assert preprocessor.stds_["HR"] > 0

def test_missingness_mask_accuracy(mock_patients):
    preprocessor = SepsisPreprocessor()
    preprocessor.fit(mock_patients)

    # Patient 1 HR has NaNs at index 1 and 2
    features, targets, raw_vals = preprocessor.transform_patient(mock_patients[0], include_missingness_mask=True)
    
    # Feature dimension should be 2 * 40 = 80
    assert features.shape == (5, 80)
    assert targets.shape == (5,)

    # Find HR index
    hr_idx = preprocessor.feature_columns.index("HR")
    hr_mask_idx = 40 + hr_idx

    # In Patient 1, HR is [80.0, NaN, NaN, 95.0, 100.0]
    # The mask marks observed values with 1 and missing values with 0.
    expected_mask = np.array([1.0, 0.0, 0.0, 1.0, 1.0])
    np.testing.assert_array_equal(features[:, hr_mask_idx], expected_mask)

def test_ablation_baseline_transform_shape(mock_patients):
    preprocessor = SepsisPreprocessor()
    preprocessor.fit(mock_patients)

    # Without missingness mask (Ablation baseline models)
    features, targets, _ = preprocessor.transform_patient(mock_patients[0], include_missingness_mask=False)
    assert features.shape == (5, 40)

def test_preprocessor_serialization(mock_patients, tmp_path):
    preprocessor = SepsisPreprocessor()
    preprocessor.fit(mock_patients)

    save_path = tmp_path / "preprocessor.pkl"
    preprocessor.save(save_path)
    assert os.path.exists(save_path)

    loaded_preprocessor = SepsisPreprocessor.load(save_path)
    assert loaded_preprocessor.is_fitted
    assert loaded_preprocessor.means_ == preprocessor.means_
    assert loaded_preprocessor.impute_medians_ == preprocessor.impute_medians_

def test_patient_split_no_leakage():
    mock_files = [f"p{i:06d}.psv" for i in range(100)]
    train, val, test = split_patient_cohorts(mock_files, train_ratio=0.7, val_ratio=0.15, test_ratio=0.15, seed=42)

    assert len(train) == 70
    assert len(val) == 15
    assert len(test) == 15
    
    # Set intersections must be empty
    assert len(set(train).intersection(set(val))) == 0
    assert len(set(train).intersection(set(test))) == 0
    assert len(set(val).intersection(set(test))) == 0
