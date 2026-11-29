import pytest
import os
import pandas as pd
from pathlib import Path
from ml.src.dataset_loader import (
    get_cohort_directories,
    list_patient_files,
    load_patient_psv,
    load_cohort,
    compute_dataset_summary,
    ALL_EXPECTED_COLUMNS,
    VITAL_SIGNS,
    LAB_VARIABLES,
    DEMOGRAPHIC_VARIABLES
)

def test_get_cohort_directories(physionet_raw_dir):
    dirs = get_cohort_directories(physionet_raw_dir)
    assert "SetA" in dirs
    assert "SetB" in dirs
    assert os.path.isdir(dirs["SetA"])
    assert os.path.isdir(dirs["SetB"])

def test_list_patient_files(physionet_raw_dir):
    # Test limiting file listing
    files = list_patient_files(root_dir=physionet_raw_dir, cohort="SetA", max_patients=10)
    assert len(files) == 10
    assert files[0].endswith(".psv")

def test_load_real_patient_psv(physionet_raw_dir):
    files = list_patient_files(root_dir=physionet_raw_dir, cohort="SetA", max_patients=1)
    assert len(files) == 1
    
    df = load_patient_psv(files[0])
    assert isinstance(df, pd.DataFrame)
    assert len(df) > 0
    assert "patient_id" in df.columns
    assert df["patient_id"].iloc[0] == Path(files[0]).stem

    # Check that all 41 expected columns are present
    for col in ALL_EXPECTED_COLUMNS:
        assert col in df.columns, f"Expected column {col} missing from loaded patient"

def test_schema_validation_failure(tmp_path):
    # Create invalid psv missing columns
    bad_file = tmp_path / "bad_patient.psv"
    bad_df = pd.DataFrame({"HR": [80, 85], "Temp": [37.0, 37.2]})
    bad_df.to_csv(bad_file, sep="|", index=False)

    with pytest.raises(ValueError, match="fails schema validation"):
        load_patient_psv(bad_file)

def test_load_cohort_and_summary(physionet_raw_dir):
    files = list_patient_files(root_dir=physionet_raw_dir, cohort="SetA", max_patients=5)
    cohort = load_cohort(files)
    assert len(cohort) == 5

    summary = compute_dataset_summary(cohort)
    assert summary["total_patients"] == 5
    assert summary["total_hours"] > 0
    assert "sepsis_positive_patients" in summary
    assert "hourly_sepsis_prevalence_pct" in summary
