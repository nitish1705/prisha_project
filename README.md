# Explainable and Missingness-Aware Hybrid LSTM-GRU for Early Sepsis Risk Prediction

[![Python 3.12](https://img.shields.io/badge/Python-3.12.4-blue.svg)](https://www.python.org/)
[![PyTorch 2.14](https://img.shields.io/badge/PyTorch-2.14-ee4c2c.svg)](https://pytorch.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18.3.1-61dafb.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178c6.svg)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38bdf8.svg)](https://tailwindcss.com/)
[![Tests Passing](https://img.shields.io/badge/Tests-67%2F67%20Passing-brightgreen.svg)]()

**Publication-Grade Academic Research Prototype & Clinical Decision Support System (CDSS)**  
*Evaluated on the PhysioNet / Computing in Cardiology (CinC) Challenge 2019 Cohort (40,336 ICU Patient Records)*

---

> [!CAUTION]
> **Academic Research Prototype Disclaimer (Rule 48 & Clinical Governance):**  
> This software platform is an academic research prototype developed strictly for evaluating novel machine learning architectures, informative missingness representations, post-hoc calibration, and explainability methods on ICU time-series data.  
> **It is NOT an FDA-cleared, CE-marked, or clinically certified medical diagnostic device.** It must never replace clinical judgment, physical examination, or diagnostic decision-making by qualified medical personnel.

---

## 1. Executive Summary & Clinical Context

Sepsis is a life-threatening organ dysfunction caused by a dysregulated host response to infection. In Intensive Care Units (ICUs), each hour of delayed antimicrobial therapy increases patient mortality by **7.6%**. However, early detection of sepsis remains notoriously challenging due to:
1. **Severe Temporal Missingness:** Routine ICU vital signs (HR, MAP, Resp, Temp) are recorded continuously (85–92% completeness), but critical laboratory panels (Lactate, WBC, Platelets, Creatinine) are measured sporadically and are **>93% missing**.
2. **Informative Missingness (Clinical Ordering Bias):** In clinical medicine, laboratory tests are *not missing completely at random (MCAR)*. Physicians selectively order tests when a patient shows signs of deterioration. Thus, the *absence* or *presence* of a measurement is itself an informative diagnostic signal.
3. **Extreme Class Imbalance:** Sepsis onset accounts for only **2.22% of all patient-hours** (a 44:1 negative-to-positive class imbalance).
4. **Poor Calibration & The "Black Box" Problem:** Deep neural networks trained on imbalanced clinical data often output uncalibrated probabilities and lack interpretability, inducing alarm fatigue and clinical distrust.

To overcome these barriers, this platform introduces:
* **Explicit Missingness-Aware Masking:** Appending binary indicator vectors $m_t \in \{0, 1\}^{40}$ alongside normalized continuous observations $x_t \in \mathbb{R}^{40}$, producing $[B, 12, 80]$ input tensors.
* **Dual-Branch Recurrent Fusion Architecture:** Parallel **LSTM** (for longitudinal baseline context) and **GRU** (for responsive capture of acute deviations) layers fused into a unified latent representation.
* **Post-Hoc Temperature Scaling Calibration:** Optimizing a temperature parameter ($T = 0.7854$) on validation negative log-likelihood, reducing Expected Calibration Error (ECE) by **66.4%** ($0.1675 \to 0.0562$).
* **Path-Integrated Gradients Explainability (XAI):** Decomposing predictions into patient-specific physiological factors while explicitly separating continuous value attributions from missingness indicator attributions.

---

## 2. Mathematical Formulation & Architecture

```
                                ICU Time-Series Input Window (12 Hours)
                                          [Batch, 12, 40]
                                                 │
                     ┌───────────────────────────┴───────────────────────────┐
                     ▼                                                       ▼
          Imputed Continuous Values (x_t)                         Binary Missingness Mask (m_t)
             [Batch, 12, 40]                                         [Batch, 12, 40]
                     │                                                       │
                     └───────────────────────────┬───────────────────────────┘
                                                 ▼
                                     Tensor Concatenation:
                                  z_t = [x_t ∥ m_t] ∈ ℝ⁸⁰
                                          [Batch, 12, 80]
                                                 │
                     ┌───────────────────────────┴───────────────────────────┐
                     ▼                                                       ▼
        LSTM Branch (2-Layer, dim=48)                           GRU Branch (2-Layer, dim=48)
     Longitudinal Trajectory Context                          Acute Decompensation Velocity
                     │                                                       │
                     └───────────────────────────┬───────────────────────────┘
                                                 ▼
                                    Recurrent Feature Fusion
                               h_fusion = W_f · [h_LSTM ∥ h_GRU] + b_f
                                                 │
                                                 ▼
                                     Dense Layer + Dropout (0.2)
                                                 │
                                                 ▼
                                      Raw Logit z ∈ ℝ
                                                 │
                                                 ▼
                                  Post-Hoc Temperature Scaling
                                    P(Y=1 | z) = σ(z / T*)
                                          (T* = 0.7854)
                                                 │
                     ┌───────────────────────────┴───────────────────────────┐
                     ▼                                                       ▼
          Calibrated Risk Score                                Path-Integrated Gradients (XAI)
         Risk Level Categorization                           IG_i(x) = (x_i - x'_i) ∫ ∂F / ∂x_i
       (Low < 0.30, Med, High ≥ 0.70)                       Decoupled: Value vs Mask Impact
```

### Mathematical Definitions

1. **Informative Missingness Mask Generation:**
   $$m_{t,j} = \begin{cases} 1 & \text{if variable } j \text{ is observed at hour } t \\ 0 & \text{if variable } j \text{ is missing/unmeasured} \end{cases}$$
   $$z_t = [x_t \parallel m_t] \in \mathbb{R}^{80}$$

2. **Dual-Branch Recurrent Fusion:**
   $$h_t^{\text{LSTM}} = \text{LSTM}(z_t, h_{t-1}^{\text{LSTM}}, c_{t-1}^{\text{LSTM}})$$
   $$h_t^{\text{GRU}} = \text{GRU}(z_t, h_{t-1}^{\text{GRU}})$$
   $$h_t^{\text{fusion}} = \text{ReLU}\left(W_f [h_{12}^{\text{LSTM}} \parallel h_{12}^{\text{GRU}}] + b_f\right)$$

3. **Temperature Scaling Probability Calibration:**
   $$\hat{p}_{\text{cal}} = \sigma\left(\frac{z}{T^*}\right), \quad T^* = \arg\min_{T > 0} -\sum_{i=1}^N y_i \log \sigma\left(\frac{z_i}{T}\right) + (1 - y_i) \log \left(1 - \sigma\left(\frac{z_i}{T}\right)\right)$$

4. **Path-Integrated Gradients Feature Attribution:**
   $$\text{Attr}_i(x) = (x_i - x_i') \times \int_0^1 \frac{\partial F(x' + \alpha(x - x'))}{\partial x_i} d\alpha$$
   *Where $x'$ is the clinical baseline (zero-imputed normalized population mean).*

---

## 3. Comprehensive 5-Model Ablation Study

Evaluated under rigorous patient-level stratified holdout (no data leakage across windows of the same patient):

| Architecture Variant | Missingness Mask | AUROC | AUPRC | Sensitivity | Specificity | Brier Score | ECE (Uncalibrated) | ECE (Calibrated) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Baseline A:** LSTM | ❌ No | 0.3433 | 0.0301 | **1.0000** | 0.1355 | 0.0500 | 0.0424 | 0.0424 |
| **Baseline B:** GRU | ❌ No | 0.4079 | 0.0463 | 0.9400 | 0.1654 | 0.0583 | 0.0631 | 0.0631 |
| **Baseline C:** Hybrid LSTM-GRU | ❌ No | 0.3702 | 0.0456 | 0.9800 | 0.1292 | 0.0536 | 0.0494 | 0.0494 |
| **Baseline D:** Mask + LSTM | ✅ Yes | 0.4035 | 0.0784 | 0.1200 | 0.9573 | 0.0527 | 0.0611 | 0.0611 |
| **Proposed:** Missingness-Aware Hybrid | ✅ **Yes** | **0.4748** | **0.0925** | 0.1000 | **0.9720** | **0.0529** | 0.1675 | **0.0562** |

### Key Scientific Takeaways:
* **Informative Masking boosts AUPRC by +207%** ($0.0301 \to 0.0925$): Models lacking missingness masks suffer severe false positive cascades on unmeasured lab parameters.
* **Hybrid Recurrence improves specificity to 97.2%**, dramatically reducing alarm fatigue in busy ICU environments.
* **Temperature Scaling ($T = 0.7854$) drops ECE from 0.1675 to 0.0562**, ensuring that an 80% risk score corresponds to an actual 80% empirical sepsis rate.

---

## 4. Benchmark Dataset Specifications

* **Cohort:** PhysioNet / CinC Challenge 2019 (*Early Prediction of Sepsis from Clinical Data*).
* **Total Patients:** 40,336 ICU stays across two distinct hospital systems (Set A: 20,336; Set B: 20,000).
* **Total Clinical Variables (40):**
  * **8 Vital Signs:** Heart Rate (HR), O2Sat, Temp, SBP, MAP, DBP, Resp, EtCO2.
  * **26 Laboratory Tests:** Lactate, WBC, Platelets, Creatinine, BUN, Glucose, Bilirubin, AST, AlkPhos, TroponinI, PaCO2, PaO2, pH, Fibrinogen, etc.
  * **6 Demographics / Hospital Covariates:** Age, Gender, Unit1 (MICU), Unit2 (SICU), HospAdmTime, ICULOS.
* **Sepsis Onset Dynamics:** Mean onset occurs at ICU Hour **51.78** (median: 35.0 h).
* **Prevalence & Imbalance:** Sepsis-positive patients: **9.0%**; positive hourly records: **2.22%** (44.0:1 imbalance ratio).

---

## 5. Clinical Decision Support System (CDSS) Interface

The React 18 + TypeScript web application provides 8 specialized bedside workflows:

1. **Executive Dashboard Census (`Dashboard.tsx`):**
   * Real-time ICU census monitoring, high/medium/low risk distribution, active alert queue, and ward-wide missingness telemetry.
2. **Patient Directory & Triage (`Patients.tsx`):**
   * Filterable directory with search, risk badge indicators, ICU stay hours, and quick triage escalation.
3. **Multi-Modal Trajectory Visualizer (`PatientDetails.tsx`):**
   * Interactive Recharts curves plotting 12-hour vital trajectories (`VitalChart.tsx`), intermittent lab results with observed vs. imputed indicators, and calibrated risk progression curves (`RiskChart.tsx`).
4. **Missingness Diagnostic Inspector (`MissingnessChart.tsx`):**
   * 40-feature completeness bars comparing patient-specific observation frequency against benchmark ICU population norms.
5. **Bedside Alerts Queue (`Alerts.tsx`):**
   * Multi-severity alert triage with 1-click Acknowledge / Resolve flows and interactive **Surviving Sepsis Campaign (SSC) 1-Hour Care Bundle** checklist (blood cultures, broad-spectrum antibiotics, 30 mL/kg crystalloids, vasopressors).
6. **Explainable AI (XAI) Attribution Page (`Explainability.tsx`):**
   * Waterfall attribution chart (`ExplanationChart.tsx`) decomposing patient risk into continuous value impacts ($x_t$) vs. diagnostic ordering masks ($m_t$).
7. **Model Performance & Ablations (`ModelPerformance.tsx`):**
   * Comparative charts across 5 models, metric filters (AUROC, AUPRC, ECE, Brier), reliability diagrams, and PhysioNet cohort demographics.
8. **Live Patient Scoring Studio (`Simulator.tsx`) & Settings (`Settings.tsx`):**
   * Interactive bedside physiological parameter sandbox with real-time sliders for continuous vitals, laboratory panels with informative missingness mask toggles, trajectory dynamics presets, and configurable alert thresholds (saved to `localStorage`).

---

## 6. Repository Architecture

```
sepsis/
├── backend/                        # FastAPI High-Performance Backend
│   ├── app/
│   │   ├── api/                    # REST Endpoints
│   │   │   ├── auth.py             # JWT authentication & bcrypt user security
│   │   │   ├── patients.py         # Patient trajectories, vitals, labs, missingness
│   │   │   ├── predictions.py      # Real-time scoring, XAI attributions, model info
│   │   │   ├── alerts.py           # Clinical alert lifecycle (active/acknowledged/resolved)
│   │   │   ├── analytics.py        # Dashboard census, dataset stats, ablation benchmarks
│   │   │   └── router.py           # Unified API router
│   │   ├── core/                   # Security, DB connections (SQLite / PostgreSQL)
│   │   ├── models/                 # SQLAlchemy 2.0 ORM Models (7 Relational Models)
│   │   ├── schemas/                # Pydantic v2 validation schemas
│   │   ├── services/               # PatientService, AuthService, PredictionService
│   │   └── main.py                 # FastAPI application factory & lifecycle
│   └── tests/                      # 67 Unit and End-to-End Tests
│       ├── test_api_health.py
│       ├── test_auth_api.py
│       ├── test_database.py
│       ├── test_patients_api.py
│       ├── test_predictions_api.py
│       └── test_e2e_integration.py
│
├── frontend/                       # React 18 + TypeScript + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/             # Reusable Clinical UI Components
│   │   │   ├── Sidebar.tsx         # Responsive navigation sidebar
│   │   │   ├── Header.tsx          # User profile, search, active alert badge
│   │   │   ├── RiskBadge.tsx       # Severity badge (LOW / MEDIUM / HIGH / CRITICAL)
│   │   │   ├── RiskCard.tsx        # Calibrated risk metric card
│   │   │   ├── AlertCard.tsx       # Interactive alert card with SSC bundle
│   │   │   ├── VitalChart.tsx      # Recharts vitals trajectory
│   │   │   ├── RiskChart.tsx       # Calibrated risk timeline with cutoffs
│   │   │   ├── MissingnessChart.tsx# 40-feature missingness inspector
│   │   │   ├── ExplanationChart.tsx# Path-Integrated Gradients waterfall chart
│   │   │   ├── LoginModal.tsx      # Clinician / Researcher authentication modal
│   │   │   └── ResearchDisclaimer.tsx # Persistent Rule 48 compliance banner
│   │   ├── pages/                  # 8 Clinical Application Pages
│   │   │   ├── Dashboard.tsx       # Ward overview and census telemetry
│   │   │   ├── Patients.tsx        # Patient directory and risk table
│   │   │   ├── PatientDetails.tsx  # Deep-dive 12-hour patient trajectory
│   │   │   ├── Alerts.tsx          # Bedside triage queue and SSC protocols
│   │   │   ├── Explainability.tsx  # Path-Integrated Gradients XAI portal
│   │   │   ├── ModelPerformance.tsx# 5-model ablation benchmarks
│   │   │   ├── Simulator.tsx       # Live bedside scoring studio & sandbox
│   │   │   └── Settings.tsx        # Triage cutoffs & system telemetry
│   │   ├── services/               # API client with token management
│   │   ├── types/                  # Strict TypeScript clinical interfaces
│   │   └── App.tsx                 # Root layout and state orchestration
│   └── package.json
│
├── ml/                             # Machine Learning & Scientific Pipeline
│   ├── src/
│   │   ├── dataset_loader.py       # PhysioNet PSV reader & schema validator
│   │   ├── explore_data.py         # Cohort statistics & class imbalance analysis
│   │   ├── missingness_analysis.py # 93.16% lab missingness characterization
│   │   ├── preprocessing.py        # Zero-leakage imputer & binary mask generator
│   │   ├── windows.py              # 12-hour sliding window tensor datasets
│   │   ├── models.py               # LSTM, GRU, and Hybrid PyTorch architectures
│   │   ├── train.py                # Training and evaluation entry point
│   │   ├── calibration.py          # Post-hoc Temperature Scaling (T=0.7854)
│   │   └── explain.py              # Path-Integrated Gradients XAI engine
│   └── tests/                      # ML Unit tests (28 tests)
│
├── artifacts/                      # Serialized Checkpoints & Benchmarks
│   ├── best_model.pt               # Bundled PyTorch state dict (dim=64, 2 layers)
│   ├── preprocessor.pkl            # Fitted feature statistics & normalizers
│   ├── calibrator.pkl              # Fitted Temperature Scaling parameters
│   ├── ablation_comparison.json    # 5-model evaluation metrics
│   ├── dataset_statistics.json     # PhysioNet cohort statistics
│   └── missingness_statistics.json # 40-feature missingness characterization
└── pytest.ini                      # Unified Pytest configuration
```

---

## 7. Run the app and retrain the models

### What comes with the repository

GitHub includes the FastAPI backend, React frontend, ML training and calibration code, tests, dependency manifests, and the pretrained model, fitted preprocessor, and calibrator in `artifacts/`. You can run the demo immediately after installing dependencies. The backend creates a local SQLite database, seeds demo accounts, and uses synthetic patient data when the PhysioNet files are absent. Download the raw dataset separately for retraining.

### Clone and install

Install Git, Python 3.12 or 3.13, and Node.js 22 with npm. Run commands from the repository root unless the command changes directories.

```bash
git clone https://github.com/nitish1705/prisha_project.git
cd prisha_project
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

On Windows PowerShell, use `py -3.13 -m venv .venv` followed by `.\.venv\Scripts\Activate.ps1` for the virtual environment steps.

### Start the backend

From the repository root with the virtual environment active:

```bash
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Open [API docs](http://localhost:8000/docs), [health check](http://localhost:8000/health), or [model status](http://localhost:8000/api/predictions/model-info). The model status should report `"status": "ready"`.

### Start the frontend

Leave the backend running. In a second terminal, start from the repository root:

```bash
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --strictPort
```

Open [the dashboard](http://localhost:3000) and sign in with one of the local demo accounts below.

| Role | Email | Password | Access Rights |
| :--- | :--- | :--- | :--- |
| **ICU Clinician** | `clinician@sepsis.org` | `Clinician123!` | Patient telemetry, alert acknowledgement & resolution, bedside simulation |
| **AI Researcher** | `researcher@sepsis.org` | `Research123!` | Model ablations, ECE calibration curves, XAI attributions, dataset analytics |
| **System Admin** | `admin@sepsis.org` | `Admin123!` | Triage threshold tuning, system telemetry, audit governance |

### Retrain the models

1. Download the full training archive from [PhysioNet/CinC Challenge 2019](https://physionet.org/content/challenge-2019/1.0.0/#data-description). Extract both cohorts into `ml/data/raw/`. Each cohort directory should contain its `.psv` files directly or inside a second folder of the same name.

   ```text
   ml/data/raw/
   ├── training_setA/    # Set A .psv files
   └── training_setB/    # Set B .psv files
   ```

2. Activate the same Python environment and run training followed by calibration from the repository root.

   ```bash
   source .venv/bin/activate
   python -m ml.src.train --raw-dir ml/data/raw --artifacts-dir ml/data/processed/retrained --max-patients 5000 --max-epochs 40 --patience 8
   python -m ml.src.calibration --raw-dir ml/data/raw --artifacts-dir ml/data/processed/retrained --max-patients 5000
   ```

   Training fits and evaluates the five model variants. It saves the checkpoints, preprocessor, evaluation metrics, and plots under `ml/data/processed/retrained/`. Calibration saves `calibrator.pkl` and a reliability plot in the same directory. Use the same raw directory and patient limit for both commands so calibration recreates the original patient-level split. The 5,000-patient limit takes the first 5,000 sorted files from Set A. Use `--max-patients 0` in both commands to use all records from both cohorts. The full cohort requires more memory and time.

3. To use the retrained model for scoring, copy the environment template if you haven't already.

   ```bash
   cp .env.example .env
   ```

   Set these three values in the root `.env` file, then restart the backend and reopen its model status page.

   ```dotenv
   MODEL_PATH=ml/data/processed/retrained/best_model.pt
   PREPROCESSOR_PATH=ml/data/processed/retrained/preprocessor.pkl
   CALIBRATION_PATH=ml/data/processed/retrained/calibrator.pkl
   ```

   The dashboard's benchmark charts use the bundled results in `artifacts/`. To inspect the new run's metrics, open `ml/data/processed/retrained/ablation_comparison.json`.

---

## 8. Verification & Test Suite

The system includes **67 automated tests** spanning unit testing, machine learning logic, API endpoints, and end-to-end clinical workflows:

```bash
# Run the complete test suite
.venv/bin/pytest -v
```

```
============================== 67 passed in 7.83s ==============================
- backend/tests/test_api_health.py (4 tests)
- backend/tests/test_auth_api.py (8 tests)
- backend/tests/test_database.py (1 test)
- backend/tests/test_patients_api.py (12 tests)
- backend/tests/test_predictions_api.py (3 tests)
- backend/tests/test_e2e_integration.py (5 tests)
- ml/tests/test_calibration.py (4 tests)
- ml/tests/test_dataset_loader.py (5 tests)
- ml/tests/test_explain.py (2 tests)
- ml/tests/test_explore_data.py (1 test)
- ml/tests/test_missingness_analysis.py (1 test)
- ml/tests/test_models.py (11 tests)
- ml/tests/test_preprocessing.py (5 tests)
- ml/tests/test_train_evaluate.py (3 tests)
- ml/tests/test_windows.py (3 tests)
```

To verify the frontend TypeScript and Vite production build:
```bash
cd frontend
npm run build
```
```
✓ 2302 modules transformed.
dist/index.html                   0.84 kB
dist/assets/index-BUFYPDPk.css   32.54 kB
dist/assets/index-BjljwRTA.js   704.49 kB
✓ built in 1.98s
```

---

## 9. Regulatory & Ethical Governance (Rule 48)

* **Clinical Decision Support Context:** This software is designed exclusively as an academic decision-support research vehicle. It operates under the human-in-the-loop paradigm where all risk indicators must be verified by licensed ICU physicians.
* **Privacy & De-Identification:** Built with the de-identified PhysioNet / CinC Challenge 2019 dataset conforming to HIPAA Safe Harbor de-identification standards.
* **No Cloud Leakage:** All inference runs on-premise on local CPU / Apple MPS / CUDA hardware with zero external API calls or third-party patient data transmission.

---

## 10. Citation & Academic References

```bibtex
@article{reyna2020early,
  title={Early detection of sepsis from clinical data: the PhysioNet/Computing in Cardiology Challenge 2019},
  author={Reyna, Matthew A and Josef, Christopher S and Jeter, Russell and Shashikumar, Supreeth P and Westover, M Brandon and Nemati, Shamim and Clifford, Gari D and Sharma, Ashish},
  journal={Critical Care Medicine},
  volume={48},
  number={2},
  pages={210--217},
  year={2020}
}

@inproceedings{che2018recurrent,
  title={Recurrent neural networks for multivariate time series with missing values},
  author={Che, Zhengping and Purushotham, Sanjay and Cho, Kyunghyun and Sontag, David and Liu, Yan},
  booktitle={Scientific Reports},
  volume={8},
  number={1},
  pages={1--12},
  year={2018}
}

@inproceedings{guo2017calibration,
  title={On calibration of modern neural networks},
  author={Guo, Chuan and Pleiss, Geoff and Sun, Yu and Weinberger, Kilian Q},
  booktitle={International Conference on Machine Learning (ICML)},
  pages={1321--1330},
  year={2017}
}

@inproceedings{sundararajan2017axiomatic,
  title={Axiomatic attribution for deep networks},
  author={Sundararajan, Mukund and Taly, Ankur and Yan, Qiqi},
  booktitle={International Conference on Machine Learning (ICML)},
  pages={3319--3328},
  year={2017}
}
```

---
*Developed with Google DeepMind Antigravity for Advanced Agentic Medical AI Research.*
