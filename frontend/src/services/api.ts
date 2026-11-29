import {
  PatientSummary,
  PatientDetail,
  VitalTrajectoryPoint,
  LabTrajectoryPoint,
  RiskHistoryPoint,
  PatientMissingness,
  PatientExplanation,
  AlertItem,
  DashboardSummary,
  DatasetAnalytics,
  ModelPerformance,
  User,
  RiskLevel,
  AlertStatus,
  ModelInfo,
  SystemInfo,
  LiveScoreResponse,
  EmailDeliveryLogResponse,
  TestEmailAlertRequest,
  TestEmailAlertResponse
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

class ApiClient {
  private getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = localStorage.getItem('sepsis_access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const config: RequestInit = {
      ...options,
      headers: {
        ...this.getHeaders(),
        ...(options.headers || {})
      }
    };

    try {
      const response = await fetch(url, config);
      if (!response.ok) {
        let errorMsg = `HTTP Error ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          if (errorData.detail) {
            errorMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail);
          }
        } catch {
          // ignore non-json error
        }
        throw new Error(errorMsg);
      }
      return await response.json();
    } catch (err: any) {
      console.error(`API Error on ${endpoint}:`, err.message);
      throw err;
    }
  }

  // Authentication
  async login(email: string, password: string): Promise<{ access_token: string; role: string; name: string; email: string; user_id: string }> {
    const res = await this.request<{ access_token: string; role: string; name: string; email: string; user_id: string }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }
    );
    localStorage.setItem('sepsis_access_token', res.access_token);
    return res;
  }

  async getMe(): Promise<User> {
    return this.request<User>('/auth/me');
  }

  logout(): void {
    localStorage.removeItem('sepsis_access_token');
  }

  // Dashboard Census
  async getDashboardSummary(): Promise<DashboardSummary> {
    return this.request<DashboardSummary>('/dashboard/summary');
  }

  // Patients
  async getPatients(params: {
    skip?: number;
    limit?: number;
    risk_level?: RiskLevel;
    search?: string;
    sort_by?: string;
  } = {}): Promise<{ total: number; page: number; page_size: number; patients: PatientSummary[] }> {
    const query = new URLSearchParams();
    if (params.skip !== undefined) query.set('skip', params.skip.toString());
    if (params.limit !== undefined) query.set('limit', params.limit.toString());
    if (params.risk_level) query.set('risk_level', params.risk_level);
    if (params.search) query.set('search', params.search);
    if (params.sort_by) query.set('sort_by', params.sort_by);

    const qs = query.toString();
    return this.request<{ total: number; page: number; page_size: number; patients: PatientSummary[] }>(
      `/patients${qs ? `?${qs}` : ''}`
    );
  }

  async getPatientDetails(patientId: string): Promise<PatientDetail> {
    return this.request<PatientDetail>(`/patients/${encodeURIComponent(patientId)}`);
  }

  async getPatientVitals(patientId: string): Promise<{ patient_id: string; patient_code: string; total_hours: number; trajectory: VitalTrajectoryPoint[] }> {
    return this.request<{ patient_id: string; patient_code: string; total_hours: number; trajectory: VitalTrajectoryPoint[] }>(
      `/patients/${encodeURIComponent(patientId)}/vitals`
    );
  }

  async getPatientLabs(patientId: string): Promise<{ patient_id: string; patient_code: string; total_hours: number; trajectory: LabTrajectoryPoint[] }> {
    return this.request<{ patient_id: string; patient_code: string; total_hours: number; trajectory: LabTrajectoryPoint[] }>(
      `/patients/${encodeURIComponent(patientId)}/labs`
    );
  }

  async getPatientRiskHistory(patientId: string): Promise<{ patient_id: string; patient_code: string; current_risk: number; calibrated_risk: number; risk_level: RiskLevel; history: RiskHistoryPoint[] }> {
    return this.request<{ patient_id: string; patient_code: string; current_risk: number; calibrated_risk: number; risk_level: RiskLevel; history: RiskHistoryPoint[] }>(
      `/patients/${encodeURIComponent(patientId)}/risk`
    );
  }

  async getPatientMissingness(patientId: string): Promise<PatientMissingness> {
    return this.request<PatientMissingness>(`/patients/${encodeURIComponent(patientId)}/missingness`);
  }

  async getPatientExplanation(patientId: string): Promise<PatientExplanation> {
    return this.request<PatientExplanation>(`/patients/${encodeURIComponent(patientId)}/explanation`);
  }

  // Alerts
  async getAlerts(params: {
    status?: AlertStatus;
    severity?: RiskLevel;
    patient_id?: string;
    skip?: number;
    limit?: number;
  } = {}): Promise<{ total: number; active_count: number; acknowledged_count: number; resolved_count: number; alerts: AlertItem[] }> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.severity) query.set('severity', params.severity);
    if (params.patient_id) query.set('patient_id', params.patient_id);
    if (params.skip !== undefined) query.set('skip', params.skip.toString());
    if (params.limit !== undefined) query.set('limit', params.limit.toString());

    const qs = query.toString();
    return this.request<{ total: number; active_count: number; acknowledged_count: number; resolved_count: number; alerts: AlertItem[] }>(
      `/alerts${qs ? `?${qs}` : ''}`
    );
  }

  async acknowledgeAlert(alertId: string): Promise<{ id: string; status: AlertStatus; message: string }> {
    return this.request<{ id: string; status: AlertStatus; message: string }>(
      `/alerts/${encodeURIComponent(alertId)}/acknowledge`,
      { method: 'POST' }
    );
  }

  async resolveAlert(alertId: string): Promise<{ id: string; status: AlertStatus; message: string }> {
    return this.request<{ id: string; status: AlertStatus; message: string }>(
      `/alerts/${encodeURIComponent(alertId)}/resolve`,
      { method: 'POST' }
    );
  }

  // Analytics
  async getDatasetAnalytics(): Promise<DatasetAnalytics> {
    return this.request<DatasetAnalytics>('/analytics/dataset');
  }

  async getModelPerformance(): Promise<ModelPerformance> {
    return this.request<ModelPerformance>('/analytics/model-performance');
  }

  async getModelInfo(): Promise<ModelInfo> {
    return this.request<ModelInfo>('/predictions/model-info');
  }

  async getSystemInfo(): Promise<SystemInfo> {
    return this.request<SystemInfo>('/info');
  }

  // Live Simulation Scoring
  async scoreObservationWindow(observations: any[], patientId: string = 'P_SIM_001'): Promise<LiveScoreResponse> {
    return this.request<LiveScoreResponse>('/predictions/score', {
      method: 'POST',
      body: JSON.stringify({ patient_id: patientId, observations })
    });
  }

  async explainObservationWindow(observations: any[], patientId: string = 'P_SIM_001'): Promise<any> {
    return this.request<any>('/predictions/explain', {
      method: 'POST',
      body: JSON.stringify({ patient_id: patientId, observations })
    });
  }

  // Clinical Email Alert Triggers & Logs
  async sendTestEmailAlert(payload?: TestEmailAlertRequest): Promise<TestEmailAlertResponse> {
    return this.request<TestEmailAlertResponse>('/alerts/send-test-email', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
  }

  async getEmailAlertLogs(limit: number = 20): Promise<EmailDeliveryLogResponse> {
    return this.request<EmailDeliveryLogResponse>(`/alerts/email-logs?limit=${limit}`);
  }
}

export const api = new ApiClient();
export default api;
