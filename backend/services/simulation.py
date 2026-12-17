"""Retention intervention simulation service."""

from __future__ import annotations

from typing import Optional

import pandas as pd

from schemas.employee import (
    EmployeeAttributes,
    RetentionInterventions,
    SimulateRequest,
    SimulateResponse,
)
from services.prediction import MODEL_FEATURES, PredictionService

JOB_LEVELS = ["Junior", "Mid", "Senior", "Lead", "Manager"]


class EmployeeNotFoundError(LookupError):
    """Raised when a requested employee_id does not exist."""


def _clean_attr_dict(row: pd.Series | dict) -> dict:
    out = {}
    for col in MODEL_FEATURES:
        val = row[col]
        if hasattr(val, "item"):
            val = val.item()
        out[col] = val
    return out


def run_simulation(
    request: SimulateRequest,
    prediction_service: PredictionService,
    employees_df: Optional[pd.DataFrame],
) -> SimulateResponse:
    """Apply retention interventions to baseline attributes and re-score via trained pipeline."""
    if request.employee_id:
        if employees_df is None or employees_df.empty:
            raise EmployeeNotFoundError("Employee dataset is unavailable.")
        match = employees_df[employees_df["employee_id"] == request.employee_id]
        if match.empty:
            raise EmployeeNotFoundError(f"Employee '{request.employee_id}' was not found.")
        row = match.iloc[0]
        employee_id = str(row["employee_id"])
        base_attrs = _clean_attr_dict(row)
    elif request.employee is not None:
        employee_id = "CUSTOM"
        base_attrs = request.employee.model_dump()
    else:
        raise ValueError("Provide either 'employee_id' or 'employee' attributes.")

    baseline_df = pd.DataFrame([base_attrs])
    baseline_prob = float(prediction_service.predict_probabilities_pct(baseline_df)[0])
    baseline_cat = prediction_service.classify_risk(baseline_prob)

    # Apply proposed retention interventions to a copy of the baseline feature vector
    modified_attrs = dict(base_attrs)
    applied: list[str] = []
    iv: RetentionInterventions = request.interventions

    if iv.salary_increase_pct > 0:
        old_income = float(modified_attrs["monthly_income"])
        new_income = int(round(old_income * (1.0 + iv.salary_increase_pct / 100.0)))
        modified_attrs["monthly_income"] = new_income
        applied.append(
            f"Salary +{iv.salary_increase_pct:.0f}% (${int(round(old_income)):,} -> ${new_income:,}/mo)"
        )

    if iv.overtime_reduced:
        if modified_attrs["overtime"] == "Yes":
            modified_attrs["overtime"] = "No"
            old_wlb = int(modified_attrs["work_life_balance"])
            if old_wlb < 4:
                modified_attrs["work_life_balance"] = min(4, old_wlb + 1)
            applied.append("Overtime reduced (Yes -> No; work-life balance adjusted)")
        else:
            applied.append("Overtime reduction toggled (employee already had No overtime)")

    if iv.promotion:
        old_level = str(modified_attrs["job_level"])
        modified_attrs["years_since_last_promotion"] = 0.0
        modified_attrs["years_in_current_role"] = 0.0
        if old_level in JOB_LEVELS:
            idx = JOB_LEVELS.index(old_level)
            if idx < len(JOB_LEVELS) - 1:
                new_level = JOB_LEVELS[idx + 1]
                modified_attrs["job_level"] = new_level
                applied.append(f"Promotion simulated ({old_level} -> {new_level})")
            else:
                applied.append("Role progression simulated (promotion tenure reset)")
        else:
            applied.append("Promotion simulated (years since last promotion reset to 0)")

    if iv.remote_days_added > 0:
        old_remote = int(modified_attrs["remote_days_per_week"])
        new_remote = min(5, old_remote + iv.remote_days_added)
        modified_attrs["remote_days_per_week"] = new_remote
        applied.append(f"Remote flexibility ({old_remote} -> {new_remote} days/week)")

    modified_df = pd.DataFrame([modified_attrs])
    simulated_prob = float(prediction_service.predict_probabilities_pct(modified_df)[0])
    simulated_cat = prediction_service.classify_risk(simulated_prob)

    diff = round(simulated_prob - baseline_prob, 2)
    direction = "decreased" if diff < -0.01 else "increased" if diff > 0.01 else "unchanged"

    return SimulateResponse(
        employee_id=employee_id,
        department=str(modified_attrs["department"]),
        job_role=str(modified_attrs["job_role"]),
        baseline_probability=round(baseline_prob, 2),
        simulated_probability=round(simulated_prob, 2),
        absolute_probability_point_difference=diff,
        percentage_point_change=diff,
        direction_of_change=direction,
        baseline_risk_category=baseline_cat,
        simulated_risk_category=simulated_cat,
        baseline_attributes=base_attrs,
        modified_attributes=modified_attrs,
        applied_interventions=applied,
        disclaimer=(
            "Hypothetical model scenario only: simulated changes re-score modified inputs through "
            "the statistical pipeline and do not establish causal real-world intervention effectiveness."
        ),
    )
