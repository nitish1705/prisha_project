import os
import json
from ml.src.missingness_analysis import analyze_missingness

def test_analyze_missingness(tmp_path, physionet_raw_dir):
    artifacts_dir = str(tmp_path / "artifacts")
    stats = analyze_missingness(raw_dir=physionet_raw_dir, sample_size=15, artifacts_dir=artifacts_dir)

    # Check top-level summary
    summary = stats["dataset_summary"]
    assert summary["patients_analyzed"] == 15
    assert summary["total_clinical_variables"] == 40
    assert 0 <= summary["overall_completeness_pct"] <= 100
    assert 0 <= summary["overall_missingness_pct"] <= 100
    assert abs((summary["overall_completeness_pct"] + summary["overall_missingness_pct"]) - 100.0) < 0.1

    # Check category averages
    cat_avg = stats["category_average_missingness"]
    assert 0 <= cat_avg["vital_signs_avg_missing_pct"] <= 100
    assert 0 <= cat_avg["laboratory_avg_missing_pct"] <= 100

    # Vital signs should have lower missingness than laboratory variables
    assert cat_avg["vital_signs_avg_missing_pct"] < cat_avg["laboratory_avg_missing_pct"]

    # Check ranked features
    assert len(stats["ranked_features"]) == 40
    first_feat = stats["ranked_features"][0]
    assert "feature" in first_feat
    assert "missing_pct" in first_feat
    assert "observed_pct" in first_feat

    # Verify generated artifact files
    assert os.path.exists(os.path.join(artifacts_dir, "missingness_statistics.json"))
    assert os.path.exists(os.path.join(artifacts_dir, "missingness_ranking.png"))
    assert os.path.exists(os.path.join(artifacts_dir, "missingness_correlation.png"))
