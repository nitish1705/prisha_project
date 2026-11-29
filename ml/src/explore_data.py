"""
Clinical data exploration and statistical distribution analysis for PhysioNet 2019.
Analyzes patient demographics, ICU stay trajectories, sepsis onset timing, and hourly class imbalance.
"""

import os
import sys
import json
from pathlib import Path
from typing import Dict, List, Optional, Any

# Ensure project root is on sys.path for direct script execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")  # Non-interactive backend for headless server generation
import matplotlib.pyplot as plt

from ml.src.dataset_loader import (
    list_patient_files,
    load_patient_psv,
    VITAL_SIGNS,
    LAB_VARIABLES,
    DEMOGRAPHIC_VARIABLES,
    DEFAULT_RAW_ROOT
)

def run_data_exploration(
    sample_size: int = 500,
    raw_dir: str = DEFAULT_RAW_ROOT,
    artifacts_dir: str = "artifacts"
) -> Dict[str, Any]:
    """
    Executes clinical exploratory data analysis across patient records.
    
    Args:
        sample_size: Number of patient files to analyze (e.g. 500 for fast, thorough profiling).
        raw_dir: Directory containing the PhysioNet dataset.
        artifacts_dir: Output directory for plots and JSON summaries.
    
    Returns:
        Dict of computed clinical and distribution statistics.
    """
    os.makedirs(artifacts_dir, exist_ok=True)
    
    # 1. Discover files
    patient_files = list_patient_files(root_dir=raw_dir, cohort="all", max_patients=sample_size)
    if not patient_files:
        raise FileNotFoundError(f"No patient PSV files found under {raw_dir}")

    patient_records = []
    sepsis_patients = []
    non_sepsis_patients = []
    
    ages = []
    genders = []
    stay_lengths = []
    sepsis_onset_hours = []
    total_hours = 0
    total_sepsis_hours = 0
    
    # Track observation frequencies
    feature_counts = {col: 0 for col in VITAL_SIGNS + LAB_VARIABLES}

    for fpath in patient_files:
        df = load_patient_psv(fpath)
        pid = Path(fpath).stem
        hours = len(df)
        total_hours += hours
        stay_lengths.append(hours)
        
        # Demographics (constant per patient, take first non-null)
        age = df["Age"].dropna().iloc[0] if not df["Age"].dropna().empty else np.nan
        gender = df["Gender"].dropna().iloc[0] if not df["Gender"].dropna().empty else np.nan
        if not np.isnan(age):
            ages.append(float(age))
        if not np.isnan(gender):
            genders.append(int(gender))

        # Check Sepsis occurrence
        sepsis_mask = df["SepsisLabel"] == 1
        has_sepsis = bool(sepsis_mask.any())
        sepsis_hours_count = int(sepsis_mask.sum())
        total_sepsis_hours += sepsis_hours_count

        if has_sepsis:
            sepsis_patients.append(pid)
            # Find first hour where SepsisLabel == 1
            first_onset = int(df.loc[sepsis_mask, "ICULOS"].iloc[0])
            sepsis_onset_hours.append(first_onset)
        else:
            non_sepsis_patients.append(pid)

        # Count non-null measurements
        for col in feature_counts:
            feature_counts[col] += int(df[col].notna().sum())

    # Compute descriptive statistics
    num_patients = len(patient_files)
    num_sepsis = len(sepsis_patients)
    patient_prevalence_pct = (num_sepsis / num_patients) * 100
    hourly_prevalence_pct = (total_sepsis_hours / total_hours) * 100 if total_hours > 0 else 0.0
    imbalance_ratio = (total_hours - total_sepsis_hours) / total_sepsis_hours if total_sepsis_hours > 0 else 0.0

    stats = {
        "cohort_overview": {
            "patients_analyzed": num_patients,
            "total_icu_hours": total_hours,
            "mean_icu_stay_hours": round(float(np.mean(stay_lengths)), 2),
            "median_icu_stay_hours": round(float(np.median(stay_lengths)), 2),
            "min_icu_stay_hours": int(np.min(stay_lengths)),
            "max_icu_stay_hours": int(np.max(stay_lengths)),
            "std_icu_stay_hours": round(float(np.std(stay_lengths)), 2),
        },
        "class_imbalance": {
            "sepsis_positive_patients": num_sepsis,
            "sepsis_negative_patients": len(non_sepsis_patients),
            "patient_sepsis_prevalence_pct": round(patient_prevalence_pct, 2),
            "total_sepsis_positive_hours": total_sepsis_hours,
            "total_sepsis_negative_hours": total_hours - total_sepsis_hours,
            "hourly_sepsis_prevalence_pct": round(hourly_prevalence_pct, 3),
            "hourly_class_imbalance_ratio": f"{round(imbalance_ratio, 1)}:1 (Negative:Positive)",
            "recommended_pos_weight": round(imbalance_ratio, 2)
        },
        "demographics": {
            "mean_age": round(float(np.mean(ages)), 2) if ages else 0,
            "median_age": round(float(np.median(ages)), 2) if ages else 0,
            "min_age": round(float(np.min(ages)), 2) if ages else 0,
            "max_age": round(float(np.max(ages)), 2) if ages else 0,
            "male_count": int(sum(1 for g in genders if g == 1)),
            "female_count": int(sum(1 for g in genders if g == 0)),
            "male_pct": round((sum(1 for g in genders if g == 1) / len(genders)) * 100, 2) if genders else 0,
        },
        "sepsis_onset_dynamics": {
            "mean_onset_hour": round(float(np.mean(sepsis_onset_hours)), 2) if sepsis_onset_hours else 0,
            "median_onset_hour": round(float(np.median(sepsis_onset_hours)), 2) if sepsis_onset_hours else 0,
            "min_onset_hour": int(np.min(sepsis_onset_hours)) if sepsis_onset_hours else 0,
            "max_onset_hour": int(np.max(sepsis_onset_hours)) if sepsis_onset_hours else 0,
        },
        "top_frequent_vitals_pct": {
            k: round((v / total_hours) * 100, 2)
            for k, v in sorted(
                {k: feature_counts[k] for k in VITAL_SIGNS}.items(),
                key=lambda item: item[1],
                reverse=True
            )
        },
        "top_frequent_labs_pct": {
            k: round((v / total_hours) * 100, 2)
            for k, v in sorted(
                {k: feature_counts[k] for k in LAB_VARIABLES}.items(),
                key=lambda item: item[1],
                reverse=True
            )[:8]
        }
    }

    # Save JSON summary
    json_path = os.path.join(artifacts_dir, "dataset_statistics.json")
    with open(json_path, "w") as f:
        json.dump(stats, f, indent=2)

    # Generate Visualization: Class Imbalance & Stay Distribution
    fig, axes = plt.subplots(1, 3, figsize=(16, 5))
    fig.patch.set_facecolor("#0f172a")
    for ax in axes:
        ax.set_facecolor("#1e293b")
        ax.tick_params(colors="#cbd5e1")
        ax.spines['bottom'].set_color('#475569')
        ax.spines['top'].set_color('#475569')
        ax.spines['left'].set_color('#475569')
        ax.spines['right'].set_color('#475569')
        ax.xaxis.label.set_color('#f8fafc')
        ax.yaxis.label.set_color('#f8fafc')
        ax.title.set_color('#f8fafc')

    # 1. Patient Stay Length Distribution
    axes[0].hist(stay_lengths, bins=25, color="#6366f1", edgecolor="#312e81", alpha=0.85)
    axes[0].set_title("ICU Stay Duration (Hours)")
    axes[0].set_xlabel("Hours in ICU")
    axes[0].set_ylabel("Patient Count")

    # 2. Patient-Level vs Hourly-Level Class Imbalance
    categories = ["Patient-Level", "Hourly-Level"]
    prev_values = [patient_prevalence_pct, hourly_prevalence_pct]
    bars = axes[1].bar(categories, prev_values, color=["#f59e0b", "#ef4444"], width=0.5, edgecolor="#1e293b")
    axes[1].set_title("Sepsis Prevalence (%)")
    axes[1].set_ylabel("Prevalence (%)")
    for bar in bars:
        height = bar.get_height()
        axes[1].annotate(f'{height:.2f}%',
                         xy=(bar.get_x() + bar.get_width() / 2, height),
                         xytext=(0, 3),
                         textcoords="offset points",
                         ha='center', va='bottom', color='#f8fafc', fontweight='bold')

    # 3. Sepsis Onset Timing (for Sepsis patients)
    if sepsis_onset_hours:
        axes[2].hist(sepsis_onset_hours, bins=15, color="#10b981", edgecolor="#064e3b", alpha=0.85)
        axes[2].set_title("Hour of Sepsis Onset in ICU")
        axes[2].set_xlabel("ICU Hour (ICULOS)")
        axes[2].set_ylabel("Sepsis Cases")
    else:
        axes[2].text(0.5, 0.5, "No Sepsis cases in sample", ha='center', va='center', color='#94a3b8')

    plt.tight_layout()
    chart_path = os.path.join(artifacts_dir, "clinical_distributions.png")
    plt.savefig(chart_path, dpi=180, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()

    return stats

if __name__ == "__main__":
    print("Running PhysioNet 2019 exploratory data analysis...")
    results = run_data_exploration(sample_size=500)
    print(json.dumps(results, indent=2))
