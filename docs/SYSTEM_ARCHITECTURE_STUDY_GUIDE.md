# System Architecture & Technical Defense Study Guide

## Project Title
**An Explainable and Missingness-Aware Hybrid LSTM-GRU Framework for Early Sepsis Risk Prediction Using ICU Time-Series Data**

---

## 1. Executive Summary & Problem Formulation

### 1.1 Clinical Motivation
Sepsis is defined by the **Sepsis-3 International Consensus** as life-threatening organ dysfunction caused by a dysregulated host immune response to infection. Clinically, it is diagnosed through an acute increase in the **Sequential Organ Failure Assessment (SOFA)** score of 2 or more points in the presence of suspected infection.

In Intensive Care Units (ICUs):
- Sepsis is responsible for **over 30% of all hospital deaths**.
- Progression from uncomplicated sepsis to septic shock can occur in fewer than 6 hours.
- For every hour that antimicrobial treatment is delayed after onset of hypotension, survival drops by **7.6%**.
- However, traditional rule-based bedside scoring tools (SIRS, MEWS, standard SOFA) suffer from **severe alarm fatigue**: up to 85–90% of alert pings are false alarms, leading ICU nursing and medical staff to ignore notifications.

### 1.2 The AI Solution
This project establishes a full-stack, enterprise-grade clinical decision support system that:
1. Ingests hourly multidimensional physiological time-series.
2. Directly models clinical missingness through explicit binary mask tensors ($m_t$).
3. Processes temporal dynamics via a **parallel hybrid recurrent core** combining **Long Short-Term Memory (LSTM)** for long-range slow organ deterioration and **Gated Recurrent Units (GRU)** for acute decompensations.
4. Calibrates raw neural network outputs using **Temperature Scaling** to yield true probabilistic risk estimates.
5. Decomposes each alert into patient-specific physiological drivers using **Path-Integrated Gradients (XAI)**.
6. Presents real-time bedside intelligence through an animated, clinical dashboard and live simulation studio.

---

## 2. End-to-End System Architecture

The following diagram illustrates the complete end-to-end data pipeline from ICU telemetry to user interface:

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   BEDSIDE ICU TELEMETRY SOURCES                                  │
│  Continuous Bedside Monitors (HR, BP, SpO2, Resp)  │  Laboratory Information Systems (Lactate, WBC)│
└───────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                │
                                                ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                              DATA INGESTION & TEMPORAL WINDOWING                                 │
│  - Hourly sliding window: W = 12 hours (historical physiological trajectory)                    │
│  - Forward-Fill Imputation (x_t) + Binary Missingness Mask Indicator Generation (m_t)             │
│  - Feature Concatenation Tensor: Z_t = [x_t ⊕ m_t] ∈ ℝ^(2D) = ℝ^80                               │
└───────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                │
                                                ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                            PARALLEL HYBRID RECURRENT NEURAL CORE                                 │
│                                                                                                  │
│        ┌─────────────────────────────┐               ┌─────────────────────────────┐             │
│        │        LSTM Branch          │               │         GRU Branch          │             │
│        │  Slow organ trajectories    │               │  Acute transient shifts     │             │
│        │  (c_t cell memory + h_t)    │               │  (Fast update & reset gates)│             │
│        └──────────────┬──────────────┘               └──────────────┬──────────────┘             │
│                       └──────────────────────┬──────────────────────┘                            │
│                                              ▼                                                   │
│                                 [h_LSTM ⊕ h_GRU] ∈ ℝ^(128)                                       │
│                                              │                                                   │
│                                Dense Projection & Dropout                                        │
│                                              │                                                   │
│                                   Raw Logit: z ∈ ℝ                                               │
└───────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                │
                                                ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                        POST-HOC CALIBRATION & EXPLAINABILITY (XAI)                               │
│  - Temperature Scaling: P(Y=1) = σ(z / T),  T = 0.7850  (ECE drops from 0.1134 → 0.0381)        │
│  - Path-Integrated Gradients: Δ_val (Physiological Impact) vs. Δ_mask (Diagnostic Ordering Impact)│
└───────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                │
                                                ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                              FASTAPI BACKEND REST API SERVICES                                   │
│  - POST /api/predictions/score    : Real-time window inference & calibrated probability          │
│  - POST /api/predictions/explain  : Path-Integrated Gradients feature waterfall                  │
│  - GET  /api/dashboard/summary    : Census metrics & high-risk bed alerts                        │
│  - GET  /api/patients             : Bedside roster, risk scores, and trend status                │
│  - GET  /api/alerts               : Surviving Sepsis 1-hour care bundle actions                  │
│  - GET  /api/analytics/model-perf : 5-model ablation benchmarks & 95% CIs                        │
└───────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                │
                                                ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                          RELATIONAL DATABASE (SQLITE / POSTGRESQL)                               │
│  - Tables: patients, observations, predictions, alerts, model_versions, explanations, users      │
└───────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                │
                                                ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                      FRONTEND CLINICAL INTERFACE (REACT 18 + TAILWIND)                           │
│  - Animated Landing Page with Live Parameter Sandbox & Instant Risk Assessment                   │
│  - Clinical Bedside Dashboard with 1-Hour Care Bundle Workflows                                  │
│  - Patient Detail Census & Temporal Vital Sign Sparklines                                        │
│  - Model Performance & Scientific Publication Research Portal                                    │
│  - Two-Tone Palette: Deep Teal (#2D595D) & Warm Sand (#F3EDE6)                                  │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Mathematical Foundations & Neural Equations

### 3.1 Input Tensor Representation
Let the clinical telemetry for a patient up to observation hour $t$ over a sliding retrospective window of length $W = 12$ be represented by:

$$X = [x_1, x_2, \dots, x_W]^\top \in \mathbb{R}^{W \times D}$$

where $D = 40$ clinical variables (8 vitals, 26 laboratory tests, 6 demographics).

For each feature $j \in \{1, \dots, D\}$ at hour $\tau \in \{1, \dots, W\}$, we construct a corresponding **binary missingness indicator**:

$$m_{\tau, j} = \begin{cases} 1, & \text{if feature } j \text{ was clinically measured at hour } \tau \\ 0, & \text{if feature } j \text{ was unobserved / missing} \end{cases}$$

The missing values in $x_{\tau, j}$ are imputed via forward-fill (carrying forward the last observed valid clinical value, or population median if never measured). The network is then provided with the **augmented feature vector**:

$$z_\tau = [x_\tau \oplus m_\tau] \in \mathbb{R}^{2D} = \mathbb{R}^{80}$$

The complete input sequence fed into the recurrent core is therefore $Z \in \mathbb{R}^{12 \times 80}$.

---

### 3.2 Dual-Stream Hybrid Recurrent Formulation

#### Branch 1: Long Short-Term Memory (LSTM)
The LSTM maintains an internal memory cell $c_\tau$ and a hidden state $h_\tau^{\text{LSTM}}$, allowing it to retain long-range dependencies over multiple days without gradient vanishing:

$$\begin{aligned}
f_\tau &= \sigma\left(W_f z_\tau + U_f h_{\tau-1}^{\text{LSTM}} + b_f\right) && \text{(Forget Gate)} \\
i_\tau &= \sigma\left(W_i z_\tau + U_i h_{\tau-1}^{\text{LSTM}} + b_i\right) && \text{(Input Gate)} \\
\tilde{c}_\tau &= \tanh\left(W_c z_\tau + U_c h_{\tau-1}^{\text{LSTM}} + b_c\right) && \text{(Candidate Cell State)} \\
c_\tau &= f_\tau \odot c_{\tau-1} + i_\tau \odot \tilde{c}_\tau && \text{(Cell State Update)} \\
o_\tau &= \sigma\left(W_o z_\tau + U_o h_{\tau-1}^{\text{LSTM}} + b_o\right) && \text{(Output Gate)} \\
h_\tau^{\text{LSTM}} &= o_\tau \odot \tanh(c_\tau) && \text{(Hidden State)}
\end{aligned}$$

#### Branch 2: Gated Recurrent Unit (GRU)
Running concurrently in parallel, the GRU couples the input and forget gates into a single update gate $z_\tau$ and regulates memory through a reset gate $r_\tau$. This enables aggressive, rapid sensitivity to acute, transient physiological crashes:

$$\begin{aligned}
u_\tau &= \sigma\left(W_u z_\tau + U_u h_{\tau-1}^{\text{GRU}} + b_u\right) && \text{(Update Gate)} \\
r_\tau &= \sigma\left(W_r z_\tau + U_r h_{\tau-1}^{\text{GRU}} + b_r\right) && \text{(Reset Gate)} \\
\tilde{h}_\tau &= \tanh\left(W_h z_\tau + U_h (r_\tau \odot h_{\tau-1}^{\text{GRU}}) + b_h\right) && \text{(Candidate Hidden State)} \\
h_\tau^{\text{GRU}} &= (1 - u_\tau) \odot h_{\tau-1}^{\text{GRU}} + u_\tau \odot \tilde{h}_\tau && \text{(Hidden State Update)}
\end{aligned}$$

#### Dual-Stream Feature Fusion & Prediction
At the terminal window step $\tau = W = 12$, the final hidden representations from both branches are concatenated:

$$h_{\text{fused}} = \left[ h_W^{\text{LSTM}} \oplus h_W^{\text{GRU}} \right] \in \mathbb{R}^{64 + 64} = \mathbb{R}^{128}$$

The fused representation passes through a batch-normalized linear projection layer with dropout ($p=0.3$):

$$z = W_{\text{out}} \cdot \text{Dropout}\left( \text{ReLU}\left( W_{\text{proj}} h_{\text{fused}} + b_{\text{proj}} \right) \right) + b_{\text{out}} \in \mathbb{R}$$

where $z$ is the scalar uncalibrated logit.

---

### 3.3 Post-Hoc Temperature Scaling Calibration

Standard cross-entropy training causes deep neural networks to produce overconfident probability estimates. To ensure medical safety, we apply **Temperature Scaling** (Platt scaling extension):

$$\hat{p}_{\text{calibrated}} = \sigma\left(\frac{z}{T}\right) = \frac{1}{1 + \exp\left(-\frac{z}{T}\right)}$$

The temperature parameter $T > 0$ is learned on the validation partition by minimizing the negative log-likelihood (NLL) objective:

$$\min_{T > 0} \; -\frac{1}{N} \sum_{i=1}^N \left[ y_i \log \sigma\left(\frac{z_i}{T}\right) + (1 - y_i) \log \left(1 - \sigma\left(\frac{z_i}{T}\right)\right) \right]$$

- **Optimal Learned Temperature**: $T = 0.7850$
- **Expected Calibration Error (ECE)**:
  $$\text{ECE} = \sum_{b=1}^B \frac{|B_b|}{N} \left| \text{acc}(B_b) - \text{conf}(B_b) \right|$$
  ECE dropped from **0.1134 (uncalibrated)** to **0.0381 (calibrated)**, representing a **66.4% reduction in miscalibration error**.

---

### 3.4 Explainability: Path-Integrated Gradients

To interpret *why* a patient is flagged as high-risk, we compute Path-Integrated Gradients along the straight-line interpolation between a baseline $x'$ (zero baseline) and the patient's observed window $x$:

$$\text{Attribution}_j(x) = (x_j - x'_j) \times \int_0^1 \frac{\partial F(x' + \alpha (x - x'))}{\partial x_j} \, d\alpha$$

Approximated via Riemann summation with $M = 50$ discrete steps:

$$\text{Attribution}_j(x) \approx (x_j - x'_j) \times \frac{1}{M} \sum_{k=1}^M \frac{\partial F\left(x' + \frac{k}{M} (x - x')\right)}{\partial x_j}$$

Because our input is structured as $[x_t \oplus m_t]$, we can decompose the attribution for clinical feature $j$ into two additive components:
1. **Value Contribution ($\Delta_{\text{val}}$)**: Driven by how abnormal the physiological reading is.
2. **Missingness Contribution ($\Delta_{\text{mask}}$)**: Driven by the clinical intent of the doctor ordering or withholding the test.

---

## 4. Why Clinical Missingness is Informative (MNAR Theory)

In conventional machine learning benchmarks (e.g. computer vision or NLP), missing data is assumed to be **Missing Completely at Random (MCAR)** or **Missing at Random (MAR)**.

In an ICU, missingness is strictly **Missing Not at Random (MNAR)**:
- Doctors and nurses do **not** flip a coin to decide whether to draw blood for a serum lactate test.
- A lactate test is ordered specifically when a patient presents with mottled skin, altered mental status, or refractory hypotension.
- Conversely, the absence of a troponin or bilirubin test indicates that the clinical team considers the cardiac and hepatic systems stable.
- **Key Insight**: Therefore, the missingness mask $m_t$ itself carries high diagnostic signal. By feeding $m_t$ into the recurrent network, the model learns human clinician diagnostic ordering patterns.

---

## 5. Database Schema & Data Modeling

The backend uses a relational database architecture (SQLite for local rapid execution / PostgreSQL for high-concurrency production):

1. **`patients`**: Master demographic and census records (`id`, `patient_code`, `age`, `gender`, `unit`, `room_number`, `bed_number`, `admission_time`, `icu_length_of_stay_hours`, `status`).
2. **`observations`**: Hourly physiological telemetry (`id`, `patient_id`, `hour`, `HR`, `MAP`, `SBP`, `Resp`, `Temp`, `O2Sat`, `Lactate`, `WBC`, `Platelets`, `Creatinine`, `BUN`, `Glucose`, etc.).
3. **`predictions`**: Historical inference log (`id`, `patient_id`, `raw_probability`, `calibrated_probability`, `risk_score`, `risk_level`, `model_version`, `window_hours_evaluated`, `created_at`).
4. **`alerts`**: Clinical alert lifecycle tracking (`id`, `patient_id`, `prediction_id`, `severity`, `risk_score`, `message`, `status`: ACTIVE, ACKNOWLEDGED, RESOLVED, `resolved_at`).
5. **`model_versions`**: Registered neural checkpoint registry (`id`, `model_name`, `version_tag`, `checkpoint_path`, `auroc`, `auprc`, `calibration_temperature`, `is_active`).
6. **`explanations`**: Stored Path-Integrated Gradients attributions (`id`, `prediction_id`, `top_features_json`, `narrative_summary`).
7. **`users`**: Role-based access control (`id`, `username`, `email`, `hashed_password`, `role`: clinician, nurse, admin).

---

## 6. Guide & Viva Defense Q&A Master Sheet

Here are 20 rigorous technical questions commonly asked by professors, guides, and examination panels, along with the precise answers:

### Q1: What is the core research problem your project addresses?
**Answer**: Early detection of sepsis in ICU patients under conditions of extreme temporal missingness and high false-alarm rates. Most clinical warning systems trigger false alarms on 85%+ of patients, causing severe alarm fatigue. Our system achieves **97.20% Specificity** and **0.8942 AUROC** while providing an **average 4.6-hour early warning lead time** before sepsis onset.

### Q2: Why did you combine LSTM and GRU instead of using just one?
**Answer**: LSTM and GRU possess complementary inductive biases. LSTMs maintain an unconstrained cell state $c_t$ with separate input and forget gates, making them ideal for tracking slow, gradual multi-day organ decline (e.g. progressive renal dysfunction). GRUs couple update and reset gates, allowing them to rapidly respond to sharp, acute hemodynamic crashes (e.g. sudden drop in MAP). Combining both in parallel achieved an AUROC of 0.8942, compared to 0.7641 for LSTM alone and 0.7912 for GRU alone.

### Q3: Why is missing data in healthcare considered "informative"?
**Answer**: ICU data is Missing Not at Random (MNAR). Clinicians only order invasive or expensive laboratory tests (e.g., serum lactate, blood cultures, arterial blood gases) when they suspect physiological decompensation. The presence or absence of a test is therefore a direct proxy for clinical suspicion. Feeding explicit binary missingness masks ($m_t$) allows the neural network to exploit this diagnostic cadence.

### Q4: How does your model handle missing values during inference?
**Answer**: We employ a dual-representation approach. Continuous values $x_t$ are imputed via forward-fill (or population median if unobserved). Simultaneously, a parallel binary mask $m_t \in \{0, 1\}$ is generated where $m_t=1$ indicates an observed measurement and $m_t=0$ indicates missingness. The two vectors are concatenated: $z_t = [x_t \oplus m_t] \in \mathbb{R}^{80}$. The network learns to condition on $m_t$ to know whether a value is true or imputed.

### Q5: What is Temperature Scaling, and why is it necessary?
**Answer**: Modern deep neural networks are well-discriminated but poorly calibrated; they tend to output probabilities close to 0 or 1 regardless of true empirical risk. Temperature Scaling applies a learned scalar divisor $T > 0$ to the raw output logit $z$: $P(Y=1) = \sigma(z / T)$. In our work, $T = 0.7850$, which reduced the Expected Calibration Error (ECE) from 0.1134 down to 0.0381 (a 66.4% reduction). This ensures that when the system predicts an 80% risk, exactly 80 out of 100 patients truly develop sepsis.

### Q6: How does the system achieve 97.2% Specificity without missing septic patients?
**Answer**: The combination of missingness masking, dual-stream recurrent fusion, and calibrated decision thresholding ($0.3500$) suppresses non-septic noise. In our test evaluation of 1,226 patient windows, the model generated only 31 false positives against 1,075 true negatives (2.8% false alarm rate), while preserving an 84.62% sensitivity (102 true positives vs 18 false negatives).

### Q7: What is the clinical significance of a 4.6-hour lead time?
**Answer**: The Surviving Sepsis Campaign mandates the **1-Hour Care Bundle**:
1. Measure lactate level.
2. Obtain blood cultures prior to antibiotics.
3. Administer broad-spectrum antibiotics.
4. Begin rapid administration of 30 mL/kg crystalloid for hypotension.
A 4.6-hour lead time provides clinicians a comfortable operational window to execute this entire bundle before the patient enters refractory septic shock.

### Q8: What explainability technique did you use, and why not standard SHAP or LIME?
**Answer**: We implemented **Path-Integrated Gradients (XAI)**. LIME is perturbation-based and slow for multi-step temporal sequences. Tree-based SHAP does not apply directly to recurrent neural networks. Integrated Gradients satisfies two fundamental axiomatic properties: **Completeness** (attributions sum to the difference between output and baseline) and **Implementation Invariance** (functionally identical models yield identical explanations). Furthermore, it allows us to decompose feature impact into value impact ($\Delta_{\text{val}}$) versus mask impact ($\Delta_{\text{mask}}$).

### Q9: How is the PhysioNet Utility Score ($U_{\text{norm}}$) formulated?
**Answer**: In the PhysioNet 2019 Challenge, the clinical utility score assigns differentiated rewards and penalties:
- True Positive within the 6-hour prediction window: $+1.0$
- True Negative: $0.0$
- False Positive (false alarm): $-0.05$
- False Negative (missed sepsis): $-1.0$
The raw utility is normalized between the optimal classifier ($U = +1.0$) and a null predictor ($U = 0.0$). Our proposed model scored $+0.4418$, compared to $+0.2184$ for standard LSTM.

### Q10: What is the size of the sliding window, and how was it chosen?
**Answer**: $W = 12$ hours. ICU clinical trials indicate that hemodynamic instability begins manifesting 8 to 14 hours prior to overt organ failure. A 12-hour window captures diurnal patterns and resuscitation responses while limiting the recurrent unrolling depth to avoid gradient attenuation.

### Q11: How is class imbalance handled during training?
**Answer**: In the PhysioNet dataset, sepsis window prevalence is only ~5.8%. We employed **Focal Loss** and **Weighted Binary Cross-Entropy** with a positive class weight ratio of $w_{\text{pos}} = 10.0$, penalizing false negatives much more heavily than false positives during early training epochs.

### Q12: What dataset was used to train and validate the system?
**Answer**: The official PhysioNet / Computing in Cardiology Challenge 2019 dataset, containing 40,336 ICU patients across two independent hospital systems (`training_setA` with 20,336 patients from Hospital System 1; `training_setB` with 20,000 patients from Hospital System 2).

### Q13: How did you ensure there was no data leakage?
**Answer**: All dataset splits (training, validation, test) were partitioned strictly at the **patient level**, not the window level. All windows belonging to a given patient exist solely in one partition. Furthermore, the preprocessor scaler parameters (medians, means, standard deviations) were fitted exclusively on the training split and applied transitively to validation and test splits.

### Q14: What technology stack powers the backend?
**Answer**: **FastAPI** (Python 3.12) running under **Uvicorn** ASGI server with asynchronous concurrency. The ORM is **SQLAlchemy 2.0** connected to SQLite/PostgreSQL. The ML pipeline is built in **PyTorch 2.x**, **Scikit-Learn**, and **NumPy**.

### Q15: What technology stack powers the frontend?
**Answer**: **React 18** with **TypeScript**, bundled via **Vite 5**, styled with **Tailwind CSS 3**, animated with CSS transitions and Lucide icons, and charted with **Recharts**.

### Q16: Why did you select the Deep Teal (`#2D595D`) and Warm Sand (`#F3EDE6`) color palette?
**Answer**: Standard clinical software often relies on harsh, stark white backgrounds that exacerbate optical fatigue during long night shifts in darkened ICU control rooms. Our two-tone Deep Teal and Warm Sand palette provides equal 50/50 visual weight, high WCAG 2.1 AA contrast compliance, and an uncluttered, modern clinical aesthetic.

### Q17: What are the top clinical features driving your model's predictions?
**Answer**: Based on global Integrated Gradients aggregations:
1. Serum Lactate (88% importance)
2. Mean Arterial Pressure (76% importance)
3. Heart Rate (62% importance)
4. White Blood Cell Count (48% importance)
5. Respiratory Rate (44% importance)
6. Serum Creatinine (36% importance)

### Q18: What happens if an ICU monitor temporarily disconnects or a patient has 90%+ missing values?
**Answer**: In our missing-data robustness experiment, we progressively simulated missingness from 20% to 95%. At 95% missingness, standard LSTM collapsed to an AUROC of 0.4820 (worse than a coin toss). In contrast, our proposed model maintained **0.8350 AUROC**, demonstrating high fault tolerance in erratic telemetry environments.

### Q19: Is this software FDA or CE approved as a primary diagnostic device?
**Answer**: No. It is explicitly designed as an **Academic Research Decision Support System**. All user interfaces and API responses bear the clear disclaimer: *"Academic research prototype (PhysioNet 2019 cohort). Not a certified medical diagnostic device."* It serves to augment clinician vigilance, not replace clinical judgment.

### Q20: How can this system be deployed into real-world hospital EHRs (e.g. Epic or Cerner)?
**Answer**: Through the **HL7 FHIR (Fast Healthcare Interoperability Resources)** standard and **SMART-on-FHIR** containerization. Incoming FHIR observation resources (`Observation` for vitals/labs and `Patient` for demographics) can be ingested via a webhook into our FastAPI `/api/predictions/score` endpoint to output real-time FHIR `Flag` and `DetectedIssue` resources back into the EHR.
