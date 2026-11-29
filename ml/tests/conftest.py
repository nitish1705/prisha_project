from pathlib import Path

import pytest

from ml.src.dataset_loader import DEFAULT_RAW_ROOT, get_cohort_directories


@pytest.fixture(scope="session")
def physionet_raw_dir():
    """Require the optional PhysioNet files only for dataset integration tests."""
    try:
        cohorts = get_cohort_directories(DEFAULT_RAW_ROOT)
    except FileNotFoundError:
        pytest.skip("Download both PhysioNet cohorts to ml/data/raw to run this test.")
    if any(not any(Path(directory).glob("*.psv")) for directory in cohorts.values()):
        pytest.skip("Both PhysioNet cohorts must contain .psv files.")
    return DEFAULT_RAW_ROOT
