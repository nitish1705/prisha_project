import os
import json
from ml.src.explore_data import run_data_exploration

def test_run_data_exploration(tmp_path, physionet_raw_dir):
    artifacts_dir = str(tmp_path / "artifacts")
    stats = run_data_exploration(raw_dir=physionet_raw_dir, sample_size=15, artifacts_dir=artifacts_dir)
    
    # Assert structural integrity of computed stats
    assert "cohort_overview" in stats
    assert stats["cohort_overview"]["patients_analyzed"] == 15
    assert stats["cohort_overview"]["total_icu_hours"] > 0
    assert stats["cohort_overview"]["mean_icu_stay_hours"] > 0

    assert "class_imbalance" in stats
    assert "hourly_class_imbalance_ratio" in stats["class_imbalance"]
    assert "hourly_sepsis_prevalence_pct" in stats["class_imbalance"]

    assert "demographics" in stats
    assert "mean_age" in stats["demographics"]
    assert "male_count" in stats["demographics"]

    # Verify generated artifact files
    json_file = os.path.join(artifacts_dir, "dataset_statistics.json")
    png_file = os.path.join(artifacts_dir, "clinical_distributions.png")
    
    assert os.path.exists(json_file), "JSON statistics summary was not created"
    assert os.path.exists(png_file), "Distribution chart PNG was not created"
    
    # Verify JSON content is readable
    with open(json_file) as f:
        loaded = json.load(f)
        assert loaded["cohort_overview"]["patients_analyzed"] == 15
