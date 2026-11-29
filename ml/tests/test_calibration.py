import os
import pytest
import numpy as np
from ml.src.calibration import (
    TemperatureScalingCalibrator,
    PlattScalingCalibrator,
    plot_reliability_diagram,
    calibrate_and_save_artifacts
)
from ml.src.evaluate import compute_expected_calibration_error

def test_temperature_scaling_optimization():
    # Simulated over-confident model on validation set
    val_logits = np.array([-4.0, -3.5, -2.5, -1.8, 1.5, 2.8, 3.2, 4.0] * 20)
    val_labels = np.array([0, 0, 0, 0, 1, 1, 1, 1] * 20)

    calibrator = TemperatureScalingCalibrator()
    calibrator.fit(val_logits, val_labels)

    assert calibrator.is_fitted
    assert calibrator.temperature > 0.0

    test_logits = np.array([-2.0, 0.0, 2.0])
    cal_probs = calibrator.calibrate(test_logits)
    assert len(cal_probs) == 3
    assert np.all(cal_probs >= 0.0) and np.all(cal_probs <= 1.0)
    # Monotonicity preserved
    assert cal_probs[0] < cal_probs[1] < cal_probs[2]

def test_platt_scaling():
    val_logits = np.array([-3.0, -1.0, 1.0, 3.0] * 25)
    val_labels = np.array([0, 0, 1, 1] * 25)

    calibrator = PlattScalingCalibrator()
    calibrator.fit(val_logits, val_labels)
    assert calibrator.is_fitted

    cal_probs = calibrator.calibrate(np.array([-1.0, 1.0]))
    assert np.all(cal_probs >= 0.0) and np.all(cal_probs <= 1.0)

def test_calibrator_serialization(tmp_path):
    val_logits = np.array([-2.0, 2.0] * 10)
    val_labels = np.array([0, 1] * 10)

    calibrator = TemperatureScalingCalibrator()
    calibrator.fit(val_logits, val_labels)

    save_path = tmp_path / "calibrator.pkl"
    calibrator.save(save_path)
    assert os.path.exists(save_path)

    loaded = TemperatureScalingCalibrator.load(save_path)
    assert loaded.is_fitted
    assert np.isclose(loaded.temperature, calibrator.temperature)

def test_reliability_diagram_and_artifact_generation(tmp_path):
    artifacts_dir = str(tmp_path / "artifacts")
    val_logits = np.random.randn(80)
    val_labels = (val_logits > 0.5).astype(int)
    test_logits = np.random.randn(40)
    test_labels = (test_logits > 0.5).astype(int)

    summary = calibrate_and_save_artifacts(
        val_logits, val_labels, test_logits, test_labels, artifacts_dir=artifacts_dir
    )

    assert "temperature" in summary
    assert os.path.exists(os.path.join(artifacts_dir, "calibrator.pkl"))
    assert os.path.exists(os.path.join(artifacts_dir, "reliability_diagram.png"))
