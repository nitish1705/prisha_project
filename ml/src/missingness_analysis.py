"""
Missingness analysis module for PhysioNet 2019 Sepsis Challenge.
Quantifies feature-level missingness rates, patient trajectory completeness,
and informative co-missingness correlation patterns.
"""

import os
import sys
import json
from pathlib import Path
from typing import Dict, List, Optional, Any, Tuple

# Ensure project root is on sys.path for direct script execution
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from ml.src.dataset_loader import (
    list_patient_files,
    load_patient_psv,
    ALL_CLINICAL_FEATURES,
    VITAL_SIGNS,
    LAB_VARIABLES,
    DEMOGRAPHIC_VARIABLES,
    DEFAULT_RAW_ROOT
)

def analyze_missingness(
    sample_size: int = 300,
    raw_dir: str = DEFAULT_RAW_ROOT,
    artifacts_dir: str = "artifacts"
) -> Dict[str, Any]:
    """
    Performs comprehensive missingness evaluation across patient records.
    
    Args:
        sample_size: Number of patient files to analyze.
        raw_dir: Dataset directory.
        artifacts_dir: Output directory for plots and JSON summaries.
    
    Returns:
        Dict of missingness statistics and co-missingness patterns.
    """
    os.makedirs(artifacts_dir, exist_ok=True)
    patient_files = list_patient_files(root_dir=raw_dir, cohort="all", max_patients=sample_size)
    if not patient_files:
        raise FileNotFoundError(f"No patient PSV files found under {raw_dir}")

    # Load patient DataFrames
    all_dfs = []
    for fp in patient_files:
        df = load_patient_psv(fp)
        all_dfs.append(df)

    combined_df = pd.concat(all_dfs, ignore_index=True)
    total_hourly_observations = len(combined_df)
    total_cells = total_hourly_observations * len(ALL_CLINICAL_FEATURES)

    # 1. Feature-level missingness calculation
    feature_missing_counts = combined_df[ALL_CLINICAL_FEATURES].isna().sum()
    feature_missing_pct = (feature_missing_counts / total_hourly_observations) * 100

    # 2. Overall dataset completeness
    total_missing_cells = int(feature_missing_counts.sum())
    total_observed_cells = total_cells - total_missing_cells
    overall_completeness_pct = (total_observed_cells / total_cells) * 100
    overall_missingness_pct = (total_missing_cells / total_cells) * 100

    # 3. Stratified missingness: Sepsis vs Non-Sepsis trajectories
    sepsis_hours = combined_df[combined_df["SepsisLabel"] == 1]
    non_sepsis_hours = combined_df[combined_df["SepsisLabel"] == 0]

    sepsis_missing_pct = (sepsis_hours[ALL_CLINICAL_FEATURES].isna().sum() / len(sepsis_hours)) * 100 if len(sepsis_hours) > 0 else feature_missing_pct
    non_sepsis_missing_pct = (non_sepsis_hours[ALL_CLINICAL_FEATURES].isna().sum() / len(non_sepsis_hours)) * 100 if len(non_sepsis_hours) > 0 else feature_missing_pct

    # Calculate measurement frequency boost in Sepsis hours (Informative Missingness Evidence)
    informative_gaps = {}
    for feat in ALL_CLINICAL_FEATURES:
        non_sep_miss = float(non_sepsis_missing_pct[feat])
        sep_miss = float(sepsis_missing_pct[feat])
        # Higher observation in sepsis means sep_miss is lower than non_sep_miss
        obs_increase_in_sepsis = non_sep_miss - sep_miss
        informative_gaps[feat] = round(obs_increase_in_sepsis, 2)

    # 4. Group breakdown
    vitals_missingness = {k: round(float(feature_missing_pct[k]), 2) for k in VITAL_SIGNS}
    labs_missingness = {k: round(float(feature_missing_pct[k]), 2) for k in LAB_VARIABLES}
    demographics_missingness = {k: round(float(feature_missing_pct[k]), 2) for k in DEMOGRAPHIC_VARIABLES}

    # Ranked overall missingness
    ranked_features = [
        {
            "feature": feat,
            "category": "vital" if feat in VITAL_SIGNS else ("lab" if feat in LAB_VARIABLES else "demographic"),
            "missing_pct": round(float(feature_missing_pct[feat]), 2),
            "observed_pct": round(100.0 - float(feature_missing_pct[feat]), 2),
            "missing_count": int(feature_missing_counts[feat]),
            "sepsis_hours_missing_pct": round(float(sepsis_missing_pct[feat]), 2),
            "non_sepsis_hours_missing_pct": round(float(non_sepsis_missing_pct[feat]), 2),
            "observation_boost_in_sepsis_pct": informative_gaps[feat]
        }
        for feat in feature_missing_pct.sort_values(ascending=False).index
    ]

    stats = {
        "dataset_summary": {
            "patients_analyzed": len(patient_files),
            "total_hourly_records": total_hourly_observations,
            "total_clinical_variables": len(ALL_CLINICAL_FEATURES),
            "overall_completeness_pct": round(overall_completeness_pct, 2),
            "overall_missingness_pct": round(overall_missingness_pct, 2),
        },
        "category_average_missingness": {
            "vital_signs_avg_missing_pct": round(float(np.mean(list(vitals_missingness.values()))), 2),
            "laboratory_avg_missing_pct": round(float(np.mean(list(labs_missingness.values()))), 2),
            "demographics_avg_missing_pct": round(float(np.mean(list(demographics_missingness.values()))), 2)
        },
        "ranked_features": ranked_features,
        "vital_signs": vitals_missingness,
        "laboratory_variables": labs_missingness,
        "demographics": demographics_missingness
    }

    # Save structured JSON
    json_path = os.path.join(artifacts_dir, "missingness_statistics.json")
    with open(json_path, "w") as f:
        json.dump(stats, f, indent=2)

    # -------------------------------------------------------------
    # Visualization 1: Ranked Feature Missingness Bar Chart
    # -------------------------------------------------------------
    plt.figure(figsize=(14, 10))
    fig = plt.gcf()
    fig.patch.set_facecolor("#0f172a")
    ax = plt.gca()
    ax.set_facecolor("#1e293b")

    sorted_features = feature_missing_pct.sort_values(ascending=True)
    colors = [
        "#38bdf8" if feat in VITAL_SIGNS else ("#f43f5e" if feat in LAB_VARIABLES else "#a855f7")
        for feat in sorted_features.index
    ]

    bars = ax.barh(sorted_features.index, sorted_features.values, color=colors, height=0.7)
    ax.set_xlim(0, 105)
    ax.set_xlabel("Missingness Percentage (%)", color="#f8fafc", fontsize=12)
    ax.set_title(
        f"Missingness Rate per Clinical Variable ({len(patient_files)} ICU Patients, {total_hourly_observations} Hours)",
        color="#f8fafc",
        fontsize=14,
        pad=12
    )

    ax.tick_params(colors="#cbd5e1", labelsize=9)
    for spine in ax.spines.values():
        spine.set_color("#475569")

    # Annotate percentage numbers
    for bar in bars:
        width = bar.get_width()
        ax.text(
            width + 1.0,
            bar.get_y() + bar.get_height() / 2,
            f"{width:.1f}%",
            ha="left",
            va="center",
            color="#e2e8f0",
            fontsize=8
        )

    # Legend
    from matplotlib.patches import Patch
    legend_elements = [
        Patch(facecolor="#38bdf8", label="Vital Signs"),
        Patch(facecolor="#f43f5e", label="Laboratory Variables"),
        Patch(facecolor="#a855f7", label="Demographic / Admin"),
    ]
    ax.legend(handles=legend_elements, loc="lower right", facecolor="#0f172a", edgecolor="#475569", labelcolor="#f8fafc")

    plt.tight_layout()
    chart_path = os.path.join(artifacts_dir, "missingness_ranking.png")
    plt.savefig(chart_path, dpi=180, facecolor=fig.get_facecolor(), edgecolor="none")
    plt.close()

    # -------------------------------------------------------------
    # Visualization 2: Missingness Indicator Correlation Heatmap (ABG, CBC, Chem Co-missingness)
    # -------------------------------------------------------------
    # Binary missingness indicator matrix: 1 if missing, 0 if observed
    missing_indicator_df = combined_df[ALL_CLINICAL_FEATURES].isna().astype(int)
    # Filter out columns with constant missingness (e.g. EtCO2 100% missing) to avoid NaN correlation
    std_cols = missing_indicator_df.columns[missing_indicator_df.std() > 0]
    # Pick top 20 representative clinical features for clean heatmap
    top_heatmap_features = [
        "HR", "Temp", "MAP", "Resp", "O2Sat",
        "WBC", "Platelets", "Hct", "Hgb",
        "Glucose", "BUN", "Creatinine", "Potassium", "Calcium",
        "pH", "PaCO2", "BaseExcess", "FiO2", "Lactate", "Bilirubin_total"
    ]
    valid_features = [f for f in top_heatmap_features if f in std_cols]
    corr_matrix = missing_indicator_df[valid_features].corr()

    fig, ax = plt.subplots(figsize=(11, 9))
    fig.patch.set_facecolor("#0f172a")
    ax.set_facecolor("#1e293b")

    im = ax.imshow(corr_matrix.values, cmap="magma", vmin=-0.2, vmax=1.0)
    cbar = fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
    cbar.ax.tick_params(colors="#cbd5e1")
    cbar.set_label("Correlation of Missingness Masks", color="#f8fafc", rotation=270, labelpad=15)

    ax.set_xticks(np.arange(len(valid_features)))
    ax.set_yticks(np.arange(len(valid_features)))
    ax.set_xticklabels(valid_features, rotation=45, ha="right", color="#cbd5e1", fontsize=9)
    ax.set_yticklabels(valid_features, color="#cbd5e1", fontsize=9)
    ax.set_title("Co-Missingness Correlation Matrix (Laboratory & Vital Panels)", color="#f8fafc", fontsize=13, pad=12)

    for spine in ax.spines.values():
        spine.set_color("#475569")

    plt.tight_layout()
    corr_chart_path = os.path.join(artifacts_dir, "missingness_correlation.png")
    plt.savefig(corr_chart_path, dpi=180, facecolor=fig.get_facecolor(), edgecolor="none")
    plt.close()

    return stats

if __name__ == "__main__":
    print("Executing clinical missingness analysis...")
    res = analyze_missingness(sample_size=300)
    print(f"Overall Dataset Completeness: {res['dataset_summary']['overall_completeness_pct']}%")
    print(f"Overall Missingness: {res['dataset_summary']['overall_missingness_pct']}%")
    print(f"Vital Signs Average Missingness: {res['category_average_missingness']['vital_signs_avg_missing_pct']}%")
    print(f"Laboratory Average Missingness: {res['category_average_missingness']['laboratory_avg_missing_pct']}%")
