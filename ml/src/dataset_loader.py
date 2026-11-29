"""
Dataset loading and schema validation module for PhysioNet/CinC 2019 Sepsis Challenge.
Handles raw pipe-separated (.psv) patient observations with strict schema enforcement.
"""

import os
import glob
from pathlib import Path
from typing import List, Dict, Optional, Tuple, Union
import pandas as pd
import numpy as np

# Canonical 41 columns expected from PhysioNet 2019 Sepsis Challenge
VITAL_SIGNS = [
    "HR", "O2Sat", "Temp", "SBP", "MAP", "DBP", "Resp", "EtCO2"
]

LAB_VARIABLES = [
    "BaseExcess", "HCO3", "FiO2", "pH", "PaCO2", "SaO2", "AST", "BUN",
    "Alkalinephos", "Calcium", "Chloride", "Creatinine", "Bilirubin_direct",
    "Glucose", "Lactate", "Magnesium", "Phosphate", "Potassium",
    "Bilirubin_total", "TroponinI", "Hct", "Hgb", "PTT", "WBC", "Fibrinogen", "Platelets"
]

DEMOGRAPHIC_VARIABLES = [
    "Age", "Gender", "Unit1", "Unit2", "HospAdmTime", "ICULOS"
]

TARGET_VARIABLE = "SepsisLabel"

ALL_CLINICAL_FEATURES = VITAL_SIGNS + LAB_VARIABLES + DEMOGRAPHIC_VARIABLES
ALL_EXPECTED_COLUMNS = ALL_CLINICAL_FEATURES + [TARGET_VARIABLE]

DEFAULT_RAW_ROOT = "ml/data/raw"

def get_cohort_directories(root_dir: str = DEFAULT_RAW_ROOT) -> Dict[str, str]:
    """Resolves and validates paths to Set A and Set B directories."""
    paths = {}
    
    # Check for direct or nested directory structures
    for cohort_name, folder_name in [("SetA", "training_setA"), ("SetB", "training_setB")]:
        direct = os.path.join(root_dir, folder_name)
        nested = os.path.join(direct, folder_name)
        
        if os.path.isdir(nested):
            paths[cohort_name] = nested
        elif os.path.isdir(direct):
            paths[cohort_name] = direct
        else:
            raise FileNotFoundError(f"Cohort directory '{folder_name}' not found under '{root_dir}'.")
            
    return paths

def load_patient_psv(file_path: Union[str, Path]) -> pd.DataFrame:
    """
    Loads a single patient PSV file, validates expected columns, and annotates patient_id.
    
    Args:
        file_path: Path to the .psv file (e.g. '.../p000001.psv')
    
    Returns:
        pd.DataFrame containing patient hourly observations.
    """
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"Patient file not found: {file_path}")

    # Read pipe-delimited values
    df = pd.read_csv(path, sep="|")

    # Strict schema validation
    missing_cols = set(ALL_EXPECTED_COLUMNS) - set(df.columns)
    if missing_cols:
        raise ValueError(
            f"File '{path.name}' fails schema validation. Missing columns: {sorted(list(missing_cols))}"
        )

    # Extract patient identifier from filename (e.g. 'p000001')
    patient_id = path.stem
    df["patient_id"] = patient_id

    # Verify ICULOS monotonicity
    if "ICULOS" in df.columns:
        # Check that ICULOS is monotonically non-decreasing
        if not df["ICULOS"].is_monotonic_increasing:
            df = df.sort_values(by="ICULOS").reset_index(drop=True)

    return df

def list_patient_files(
    root_dir: str = DEFAULT_RAW_ROOT,
    cohort: str = "all",
    max_patients: Optional[int] = None
) -> List[str]:
    """
    Discovers all patient PSV files deterministically.
    
    Args:
        root_dir: Base directory containing both PhysioNet cohort folders.
        cohort: 'SetA', 'SetB', or 'all'.
        max_patients: Optional limit on the number of returned files.
    
    Returns:
        List of absolute file paths to patient .psv files.
    """
    cohort_dirs = get_cohort_directories(root_dir)
    target_dirs = []
    
    if cohort in ("SetA", "SetB"):
        target_dirs.append(cohort_dirs[cohort])
    elif cohort == "all":
        target_dirs.extend([cohort_dirs["SetA"], cohort_dirs["SetB"]])
    else:
        raise ValueError(f"Invalid cohort '{cohort}'. Must be 'SetA', 'SetB', or 'all'.")

    all_files = []
    for d in target_dirs:
        files = sorted(glob.glob(os.path.join(d, "*.psv")))
        all_files.extend(files)

    if max_patients is not None and max_patients > 0:
        all_files = all_files[:max_patients]

    return all_files

def load_cohort(
    file_paths: List[str],
    max_patients: Optional[int] = None,
    show_progress: bool = False
) -> Dict[str, pd.DataFrame]:
    """
    Loads multiple patient files into a patient-indexed dictionary of DataFrames.
    
    Returns:
        Dict mapping patient_id -> DataFrame
    """
    targets = file_paths[:max_patients] if max_patients else file_paths
    patient_dict = {}

    if show_progress:
        from tqdm import tqdm
        iterable = tqdm(targets, desc="Loading Patient Records")
    else:
        iterable = targets

    for fp in iterable:
        df = load_patient_psv(fp)
        patient_id = Path(fp).stem
        patient_dict[patient_id] = df

    return patient_dict

def compute_dataset_summary(patient_records: Union[Dict[str, pd.DataFrame], List[pd.DataFrame]]) -> Dict[str, Union[int, float]]:
    """
    Computes summary statistics across loaded patient records.
    """
    if isinstance(patient_records, dict):
        dfs = list(patient_records.values())
    else:
        dfs = patient_records

    if not dfs:
        return {"total_patients": 0, "total_hours": 0}

    total_patients = len(dfs)
    total_hours = sum(len(df) for df in dfs)
    
    # Sepsis labels
    sepsis_patients = 0
    total_sepsis_hours = 0
    
    for df in dfs:
        has_sepsis = (df["SepsisLabel"] == 1).any()
        if has_sepsis:
            sepsis_patients += 1
        total_sepsis_hours += int(df["SepsisLabel"].sum())

    return {
        "total_patients": total_patients,
        "total_hours": total_hours,
        "avg_hours_per_patient": round(total_hours / total_patients, 2),
        "sepsis_positive_patients": sepsis_patients,
        "patient_sepsis_prevalence_pct": round((sepsis_patients / total_patients) * 100, 2),
        "hourly_sepsis_prevalence_pct": round((total_sepsis_hours / total_hours) * 100, 3),
    }
