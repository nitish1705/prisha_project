import os
import json
import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any
from pathlib import Path

from backend.app.core.config import settings

logger = logging.getLogger("sepsis.email")

LOG_FILE = Path(__file__).resolve().parent.parent.parent.parent / "artifacts" / "email_notifications.json"

class EmailService:
    """
    Clinical Email Notification Service for triggering real-time hospital sepsis alerts.
    Supports real SMTP dispatch as well as persistent audit trail logging for hospital oversight.
    """
    _instance: Optional["EmailService"] = None

    def __init__(self):
        self._ensure_log_file()

    @classmethod
    def get_instance(cls) -> "EmailService":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _ensure_log_file(self) -> None:
        try:
            LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
            if not LOG_FILE.exists():
                with open(LOG_FILE, "w", encoding="utf-8") as f:
                    json.dump([], f)
        except Exception as e:
            logger.warning(f"Failed to initialize email audit log file: {e}")

    def _append_delivery_log(self, record: Dict[str, Any]) -> None:
        try:
            self._ensure_log_file()
            logs = []
            if LOG_FILE.exists():
                try:
                    with open(LOG_FILE, "r", encoding="utf-8") as f:
                        logs = json.load(f)
                except Exception:
                    logs = []
            logs.insert(0, record)
            # Keep latest 100 entries
            logs = logs[:100]
            with open(LOG_FILE, "w", encoding="utf-8") as f:
                json.dump(logs, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to append email audit log: {e}")

    def get_delivery_logs(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Returns the audit log of dispatched clinical email alerts."""
        self._ensure_log_file()
        try:
            with open(LOG_FILE, "r", encoding="utf-8") as f:
                logs = json.load(f)
                return logs[:limit]
        except Exception as e:
            logger.warning(f"Could not read email audit logs: {e}")
            return []

    def send_high_risk_sepsis_email(
        self,
        patient_id: str,
        risk_score: float,
        risk_level: str = "HIGH",
        recipient_email: Optional[str] = None,
        observations: Optional[List[Dict[str, Any]]] = None,
        top_features: Optional[List[Dict[str, Any]]] = None,
        patient_bed: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Dispatches an urgent clinical alert email to the registered clinician / ICU care team
        when a patient's predicted sepsis risk reaches the HIGH threshold.
        """
        to_email = recipient_email or settings.ALERT_DEFAULT_RECIPIENT or "alex@sepsis.org"
        from_email = settings.ALERT_EMAIL_FROM or "alerts@sepsis-hospital.org"
        pct_str = f"{risk_score * 100:.1f}%"
        bed_str = patient_bed or f"Bed-{patient_id[-2:] if len(patient_id) >= 2 else '01'}"
        now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

        subject = f"🚨 URGENT CLINICAL ALERT: High Sepsis Risk ({pct_str}) Detected - Patient {patient_id} ({bed_str})"

        # Extract latest vitals if provided
        latest_vitals_summary = ""
        if observations and len(observations) > 0:
            last = observations[-1]
            hr = last.get("HR", "--")
            map_val = last.get("MAP", "--")
            resp = last.get("Resp", "--")
            temp = last.get("Temp", "--")
            lactate = last.get("Lactate", "Unmeasured")
            latest_vitals_summary = f"HR: {hr} bpm | MAP: {map_val} mmHg | Resp: {resp} bpm | Temp: {temp}°C | Lactate: {lactate}"

        # Build Plain Text Version
        plain_text = f"""
================================================================================
🚨 URGENT HOSPITAL CLINICAL ALERT: HIGH SEPSIS RISK DETECTED
================================================================================
Timestamp: {now_utc}
Patient ID: {patient_id}
ICU Location: {bed_str}
Predicted Sepsis Probability: {pct_str}
Severity Level: {risk_level}
Telemetry Snapshot: {latest_vitals_summary or 'Continuous 12-hour sliding window telemetry'}

--------------------------------------------------------------------------------
SURVIVING SEPSIS 1-HOUR CARE BUNDLE PROTOCOL TRIGGERED:
--------------------------------------------------------------------------------
1. Measure blood lactate level immediately (re-measure if > 2 mmol/L).
2. Obtain 2 sets of blood cultures prior to administration of antibiotics.
3. Administer broad-spectrum intravenous antimicrobials.
4. Rapidly infuse 30 mL/kg crystalloid for hypotension (MAP < 65 mmHg) or lactate >= 4 mmol/L.
5. Apply vasopressors if patient is hypotensive during or after fluid resuscitation.

Access Bedside Command Center: http://localhost:3000/patients
================================================================================
SepsisAI Hospital Clinical Surveillance System
Disclaimer: Clinical decision support platform for hospital ICU teams.
"""

        # Build Rich HTML Version with Brand Colors (#2D595D and #F3EDE6)
        html_content = f"""
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>High Sepsis Risk Clinical Alert</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #F3EDE6; color: #1E3E41; margin: 0; padding: 20px;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #2D595D; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
    <!-- Header -->
    <tr>
      <td style="background-color: #2D595D; padding: 24px; text-align: left; color: #F3EDE6;">
        <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; color: #34D399; margin-bottom: 6px;">
          🚨 Hospital ICU Clinical Surveillance Alert
        </div>
        <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #FFFFFF;">
          High Sepsis Risk Alert: {pct_str}
        </h1>
        <div style="margin-top: 6px; font-size: 13px; color: #F3EDE6;">
          Patient ID: <strong>{patient_id}</strong> &bull; Location: <strong>{bed_str}</strong> &bull; {now_utc}
        </div>
      </td>
    </tr>

    <!-- Alert Score Box -->
    <tr>
      <td style="padding: 24px; background-color: #FFF1F2; border-bottom: 2px solid #F43F5E;">
        <table width="100%" border="0">
          <tr>
            <td style="font-size: 14px; font-weight: bold; color: #9F1239;">
              CALIBRATED SEPSIS PROBABILITY
            </td>
            <td style="text-align: right; font-size: 28px; font-weight: 900; color: #E11D48; font-family: monospace;">
              {pct_str}
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding-top: 8px; font-size: 12px; color: #881337;">
              Risk score exceeds hospital acute alert cutoff (&ge; 70%). Immediate clinical bedside review is indicated.
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Telemetry Snapshot -->
    {f'''
    <tr>
      <td style="padding: 20px 24px; background-color: #FAF6F0; border-bottom: 1px solid #E5DDD3;">
        <div style="font-size: 12px; font-weight: bold; color: #2D595D; margin-bottom: 6px; text-transform: uppercase;">
          Latest Telemetry Snapshot (12h Sliding Window)
        </div>
        <div style="font-size: 13px; font-family: monospace; color: #1E3E41; background: #ffffff; padding: 10px 14px; border-radius: 8px; border: 1px solid #D5C9B8;">
          {latest_vitals_summary}
        </div>
      </td>
    </tr>
    ''' if latest_vitals_summary else ''}

    <!-- Protocol Checklist -->
    <tr>
      <td style="padding: 24px;">
        <div style="font-size: 13px; font-weight: bold; color: #1E3E41; text-transform: uppercase; margin-bottom: 12px;">
          Surviving Sepsis 1-Hour Care Bundle Required Actions:
        </div>
        <ul style="margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.6; color: #2D595D;">
          <li><strong>Lactate:</strong> Measure blood lactate immediately (re-measure if &gt; 2 mmol/L).</li>
          <li><strong>Blood Cultures:</strong> Obtain 2 sets prior to starting antibiotics.</li>
          <li><strong>Antimicrobials:</strong> Administer broad-spectrum empirical IV antibiotics.</li>
          <li><strong>Fluid Resuscitation:</strong> Rapid infusion of 30 mL/kg crystalloid for hypotension (MAP &lt; 65 mmHg) or lactate &ge; 4.</li>
          <li><strong>Vasopressors:</strong> Apply vasopressor support if hypotensive during or post resuscitation.</li>
        </ul>

        <div style="margin-top: 24px; text-align: center;">
          <a href="http://localhost:3000/patients" style="display: inline-block; background-color: #2D595D; color: #F3EDE6; padding: 12px 28px; text-decoration: none; border-radius: 10px; font-size: 14px; font-weight: bold;">
            Open Patient Bedside Dashboard &rarr;
          </a>
        </div>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="background-color: #1E3E41; padding: 16px 24px; text-align: center; font-size: 11px; color: #F3EDE6; opacity: 0.85;">
        SepsisAI Hospital Management Platform &bull; Automated Telemetry Notification<br>
        Confidential Medical Communication &bull; For Authorized ICU Care Teams Only
      </td>
    </tr>
  </table>
</body>
</html>
"""

        delivery_status = "DISPATCHED"
        smtp_error: Optional[str] = None

        # Attempt Real SMTP Dispatch if Host Configured
        if settings.SMTP_HOST:
            try:
                msg = MIMEMultipart("alternative")
                msg["Subject"] = subject
                msg["From"] = from_email
                msg["To"] = to_email
                msg.attach(MIMEText(plain_text, "plain"))
                msg.attach(MIMEText(html_content, "html"))

                with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                    if settings.SMTP_TLS:
                        server.starttls()
                    if settings.SMTP_USER and settings.SMTP_PASSWORD:
                        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                    server.send_message(msg)
                delivery_status = "SENT"
                logger.info(f"Clinical alert email successfully sent to {to_email} via SMTP {settings.SMTP_HOST}")
            except Exception as e:
                delivery_status = "SIMULATED_DISPATCH"
                smtp_error = str(e)
                logger.warning(f"SMTP dispatch failed ({e}); falling back to local audit queue.")
        else:
            delivery_status = "SIMULATED_DISPATCH"
            logger.info(f"[EMAIL TRIGGER] High risk alert simulated to {to_email} for patient {patient_id} (Score: {pct_str})")

        # Create Audit Log Entry
        audit_record = {
            "id": f"email_{int(datetime.now(timezone.utc).timestamp())}_{patient_id}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "recipient": to_email,
            "patient_id": patient_id,
            "patient_bed": bed_str,
            "risk_score": round(risk_score, 4),
            "risk_level": risk_level,
            "subject": subject,
            "status": delivery_status,
            "smtp_server": settings.SMTP_HOST or "local_simulation",
            "smtp_error": smtp_error
        }
        self._append_delivery_log(audit_record)

        return {
            "success": True,
            "recipient_email": to_email,
            "patient_id": patient_id,
            "risk_score": round(risk_score, 4),
            "subject": subject,
            "delivery_status": delivery_status,
            "timestamp": audit_record["timestamp"],
            "message": f"Clinical alert email triggered to {to_email} for high risk patient {patient_id}."
        }

email_service = EmailService.get_instance()
