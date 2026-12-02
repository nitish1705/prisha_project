// Core domain types for Sepsis Clinical Decision Support Platform

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type AlertStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
export type UserRole = 'clinician' | 'researcher' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface PatientSummary {
  id: string;
  patient_code: string;
  age: number;
  gender: number; // 0 = Female, 1 = Male
  unit1?: number;
  unit2?: number;
  hosp_adm_time: number;
  icu_stay_hours: number;
  current_risk: number;
  calibrated_risk: number;
  risk_level: RiskLevel;
  active_alerts_count: number;
  created_at?: string;
}

export interface PatientDetail extends PatientSummary {
  latest_vitals: Record<string, number | null>;
  latest_labs: Record<string, number | null>;
}

export interface VitalTrajectoryPoint {
  hour: number;
  HR?: number | null;
  O2Sat?: number | null;
  Temp?: number | null;
  SBP?: number | null;
  MAP?: number | null;
  DBP?: number | null;
  Resp?: number | null;
  is_observed: Record<string, boolean>;
}

export interface LabTrajectoryPoint {
  hour: number;
  Lactate?: number | null;
  WBC?: number | null;
  Platelets?: number | null;
  Creatinine?: number | null;
  BUN?: number | null;
  Glucose?: number | null;
  pH?: number | null;
  PaCO2?: number | null;
  BaseExcess?: number | null;
  is_observed: Record<string, boolean>;
}

export interface RiskHistoryPoint {
  hour: number;
  risk_score: number;
  raw_probability: number;
  risk_level: RiskLevel;
  timestamp: string;
}

export interface FeatureMissingnessItem {
  feature: string;
  category: 'vital' | 'lab' | 'demographic';
  observed_count: number;
  missing_count: number;
  observed_pct: number;
  missing_pct: number;
}

export interface PatientMissingness {
  patient_id: string;
  patient_code: string;
  total_hours: number;
  overall_completeness_pct: number;
  overall_missingness_pct: number;
  vitals_missingness_pct: number;
  labs_missingness_pct: number;
  features: FeatureMissingnessItem[];
}

export interface ExplanationFeature {
  name: string;
  contribution: number;
  direction: 'positive' | 'negative';
  observed_value?: number | null;
  unit: string;
  value_contribution: number;
  missingness_contribution: number;
}

export interface PatientExplanation {
  patient_id: string;
  patient_code: string;
  risk_score: number;
  risk_level: RiskLevel;
  top_features: ExplanationFeature[];
  summary: string;
  timestamp: string;
  disclaimer: string;
}

export interface AlertItem {
  id: string;
  patient_id: string;
  patient_code: string;
  prediction_id?: string;
  severity: RiskLevel;
  risk_score: number;
  message: string;
  status: AlertStatus;
  created_at?: string;
  resolved_at?: string;
  email_alert_triggered?: boolean;
}

export interface DashboardSummary {
  total_patients: number;
  icu_census: number;
  high_risk_patients: number;
  medium_risk_patients: number;
  low_risk_patients: number;
  active_alerts_total: number;
  active_high_severity_alerts: number;
  average_calibrated_risk: number;
  last_updated: string;
  disclaimer: string;
}

export interface DatasetAnalytics {
  cohort_overview: Record<string, any>;
  training_statistics?: { total_patients?: number; test_patients?: number };
  class_imbalance: Record<string, any>;
  demographics: Record<string, any>;
  sepsis_onset_dynamics: Record<string, any>;
  missingness_summary: Record<string, any>;
  category_average_missingness: Record<string, any>;
  ranked_features: Array<Record<string, any>>;
}

export interface ModelAblationMetrics {
  name: string;
  description: string;
  requires_missingness_mask: boolean;
  test_metrics: {
    auroc: number;
    auprc: number;
    f1_score: number;
    sensitivity: number;
    specificity: number;
    precision: number;
    brier_score: number;
    ece: number;
    threshold_used: number;
    confusion_matrix: {
      true_negatives: number;
      false_positives: number;
      false_negatives: number;
      true_positives: number;
    };
  };
  epochs_trained: number;
  best_val_loss: number;
}

export interface ModelPerformance {
  ablation_comparison: Record<string, ModelAblationMetrics>;
  best_model_name: string;
  calibration_temperature: number;
  regulatory_disclaimer: string;
}

export interface ModelInfo {
  status: string;
  model_architecture: string;
  input_dimension: number;
  temporal_window_size_hours: number;
  calibration_method: string;
  optimal_temperature_T: number | null;
  device: string;
  preprocessor_features_count: number;
}

export interface SystemInfo {
  project: string;
  version: string;
  environment: string;
  dataset: string;
  dataset_path: string;
  model_architecture: string;
  input_features: {
    vital_signs_count: number;
    laboratory_variables_count: number;
    demographics_count: number;
    total_clinical_variables: number;
  };
  temporal_resolution: string;
  window_size: number;
  research_disclaimer: string;
}

export interface LiveScoreResponse {
  patient_id: string;
  risk_score: number;
  risk_level: RiskLevel;
  raw_probability: number;
  calibrated_probability: number;
  model_version: string;
  window_hours_evaluated: number;
  timestamp: string;
  regulatory_disclaimer?: string;
  email_alert_triggered?: boolean;
}

export interface EmailLogItem {
  id: string;
  timestamp: string;
  recipient: string;
  patient_id: string;
  patient_bed: string;
  risk_score: number;
  risk_level: string;
  subject: string;
  status: string;
  smtp_server: string;
  smtp_error?: string | null;
}

export interface EmailDeliveryLogResponse {
  total_dispatched: number;
  logs: EmailLogItem[];
}

export interface TestEmailAlertRequest {
  recipient_email?: string;
  patient_id?: string;
  risk_score?: number;
  patient_bed?: string;
}

export interface TestEmailAlertResponse {
  success: boolean;
  recipient_email: string;
  patient_id: string;
  risk_score: number;
  subject: string;
  delivery_status: string;
  timestamp: string;
  message: string;
}

