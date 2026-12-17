"""Reusable prediction and perturbation-based explainability service."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Literal

import joblib
import numpy as np
import pandas as pd

from schemas.employee import EmployeeAttributes, PredictResponse, RiskCategory, RiskDriver

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "hr_attrition.csv"
MODEL_PATH = BASE_DIR / "model" / "attrition_model.joblib"
METADATA_PATH = BASE_DIR / "model" / "model_metadata.json"

NUMERIC_FEATURES = [
    "age",
    "tenure_years",
    "monthly_income",
    "work_life_balance",
    "job_satisfaction",
    "environment_satisfaction",
    "distance_from_home",
    "remote_days_per_week",
    "years_since_last_promotion",
    "training_hours",
    "manager_rating",
    "years_in_current_role",
]

CATEGORICAL_FEATURES = [
    "department",
    "job_role",
    "job_level",
    "overtime",
]

MODEL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

FEATURE_LABELS = {
    "overtime": "Overtime Workload",
    "monthly_income": "Monthly Compensation",
    "job_satisfaction": "Job Satisfaction",
    "work_life_balance": "Work-Life Balance",
    "environment_satisfaction": "Work Environment",
    "manager_rating": "Manager Rating",
    "years_since_last_promotion": "Time Since Promotion",
    "distance_from_home": "Commute Distance",
    "remote_days_per_week": "Remote Flexibility",
    "tenure_years": "Company Tenure",
    "years_in_current_role": "Time in Current Role",
    "training_hours": "Annual Training Hours",
    "age": "Age Cohort",
    "department": "Department Baseline",
    "job_role": "Job Role Baseline",
    "job_level": "Job Level",
}


class ModelNotTrainedError(RuntimeError):
    """Raised when the serialized ML pipeline or metadata is missing."""


class PredictionService:
    """Loads the trained pipeline and performs scoring and perturbation-based explanations."""

    def __init__(self) -> None:
        self.pipeline = None
        self.metadata: dict[str, Any] = {}
        self.reference_profile: dict[str, Any] = {}
        self.loaded: bool = False
        self.load_error: str | None = None

    def load(self) -> None:
        if not MODEL_PATH.exists():
            msg = (
                f"Trained model file not found at '{MODEL_PATH}'. "
                "Please run 'python train_model.py' inside the backend directory before starting the API."
            )
            self.load_error = msg
            self.loaded = False
            raise ModelNotTrainedError(msg)

        if not METADATA_PATH.exists():
            msg = (
                f"Model metadata file not found at '{METADATA_PATH}'. "
                "Please run 'python train_model.py' inside the backend directory."
            )
            self.load_error = msg
            self.loaded = False
            raise ModelNotTrainedError(msg)

        self.pipeline = joblib.load(MODEL_PATH)
        with open(METADATA_PATH, "r", encoding="utf-8") as f:
            self.metadata = json.load(f)

        self.reference_profile = self.metadata.get("reference_profile", {})
        self.load_error = None
        self.loaded = True

    @staticmethod
    def classify_risk(probability_pct: float) -> RiskCategory:
        if probability_pct >= 60.0:
            return "High"
        if probability_pct >= 30.0:
            return "Medium"
        return "Low"

    def _sanitize_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        """Ensure all expected model features exist and invalid/missing values fall back safely."""
        clean = pd.DataFrame(index=df.index)
        for col in MODEL_FEATURES:
            fallback = self.reference_profile.get(col)
            if col not in df.columns:
                clean[col] = fallback
            else:
                series = df[col].copy()
                if col in NUMERIC_FEATURES:
                    series = pd.to_numeric(series, errors="coerce").fillna(fallback)
                else:
                    series = series.fillna(fallback).astype(str)
                clean[col] = series
        return clean[MODEL_FEATURES]

    def predict_probabilities_pct(self, df: pd.DataFrame) -> np.ndarray:
        if not self.loaded or self.pipeline is None:
            raise ModelNotTrainedError(self.load_error or "Model is not loaded.")
        clean = self._sanitize_dataframe(df)
        probs = self.pipeline.predict_proba(clean)[:, 1] * 100.0
        return np.round(probs, 2)

    @staticmethod
    def _format_value(feature: str, val: Any) -> str:
        if feature == "monthly_income":
            return f"${int(round(float(val))):,}/mo"
        if feature in {"tenure_years", "years_since_last_promotion", "years_in_current_role"}:
            return f"{float(val):.1f} yrs"
        if feature == "distance_from_home":
            return f"{int(round(float(val)))} km"
        if feature == "remote_days_per_week":
            d = int(round(float(val)))
            return f"{d} {'day' if d == 1 else 'days'}/wk"
        if feature == "training_hours":
            return f"{int(round(float(val)))} hrs"
        if feature in {"work_life_balance", "job_satisfaction", "environment_satisfaction"}:
            return f"{int(round(float(val)))}/4"
        if feature == "manager_rating":
            return f"{int(round(float(val)))}/5"
        if feature == "age":
            return f"{int(round(float(val)))} yrs"
        return str(val)

    def _build_driver(
        self,
        feature: str,
        current_val: Any,
        ref_val: Any,
        impact_pct: float,
    ) -> RiskDriver:
        label = FEATURE_LABELS.get(feature, feature)
        cur_str = self._format_value(feature, current_val)
        ref_str = self._format_value(feature, ref_val)
        direction: Literal["risk", "retention"] = "risk" if impact_pct > 0 else "retention"
        sign = "+" if impact_pct > 0 else ""

        if direction == "risk":
            desc = (
                f"Model association: {label} ({cur_str} vs. cohort baseline {ref_str}) "
                f"adds {sign}{impact_pct:.1f} percentage points to predicted risk."
            )
        else:
            desc = (
                f"Model association: {label} ({cur_str} vs. cohort baseline {ref_str}) "
                f"reduces predicted risk by {abs(impact_pct):.1f} percentage points."
            )

        return RiskDriver(
            feature=feature,
            label=label,
            current_value=cur_str,
            reference_value=ref_str,
            probability_impact_pct=round(float(impact_pct), 2),
            direction=direction,
            description=desc,
        )

    def compute_perturbation_drivers_batch(
        self,
        df: pd.DataFrame,
        base_probs_pct: np.ndarray,
        top_k: int = 3,
    ) -> tuple[list[list[RiskDriver]], list[list[RiskDriver]]]:
        """Compute one-feature-at-a-time perturbation drivers for an entire DataFrame."""
        if not self.loaded or self.pipeline is None:
            raise ModelNotTrainedError(self.load_error or "Model is not loaded.")

        clean = self._sanitize_dataframe(df).reset_index(drop=True)
        n_rows = len(clean)
        if n_rows == 0:
            return [], []

        # Stack all single-feature perturbations into one batch for fast vectorized inference
        perturbed_blocks = []
        for feat in MODEL_FEATURES:
            block = clean.copy()
            block[feat] = self.reference_profile[feat]
            perturbed_blocks.append(block)

        stacked = pd.concat(perturbed_blocks, ignore_index=True)
        stacked_probs_pct = self.pipeline.predict_proba(stacked)[:, 1] * 100.0
        # Shape: (len(MODEL_FEATURES), n_rows)
        perturbed_matrix = stacked_probs_pct.reshape(len(MODEL_FEATURES), n_rows)

        all_risk_drivers: list[list[RiskDriver]] = []
        all_retention_factors: list[list[RiskDriver]] = []

        for row_idx in range(n_rows):
            base_p = float(base_probs_pct[row_idx])
            risk_list: list[RiskDriver] = []
            retention_list: list[RiskDriver] = []

            for feat_idx, feat in enumerate(MODEL_FEATURES):
                # Exclude age from individual HR action drivers to keep explanations workplace-focused
                if feat == "age":
                    continue
                pert_p = float(perturbed_matrix[feat_idx, row_idx])
                impact_pct = round(base_p - pert_p, 2)
                if abs(impact_pct) < 0.05:
                    continue
                driver = self._build_driver(
                    feature=feat,
                    current_val=clean.iloc[row_idx][feat],
                    ref_val=self.reference_profile[feat],
                    impact_pct=impact_pct,
                )
                if impact_pct > 0:
                    risk_list.append(driver)
                else:
                    retention_list.append(driver)

            risk_list.sort(key=lambda d: d.probability_impact_pct, reverse=True)
            retention_list.sort(key=lambda d: d.probability_impact_pct)  # most negative first

            all_risk_drivers.append(risk_list[:top_k])
            all_retention_factors.append(retention_list[:top_k])

        return all_risk_drivers, all_retention_factors

    def predict_single(self, attributes: EmployeeAttributes) -> PredictResponse:
        row_df = pd.DataFrame([attributes.model_dump()])
        prob_pct = float(self.predict_probabilities_pct(row_df)[0])
        risk_cat = self.classify_risk(prob_pct)

        risk_drivers_batch, retention_batch = self.compute_perturbation_drivers_batch(
            row_df, np.array([prob_pct]), top_k=4
        )

        return PredictResponse(
            predicted_attrition_probability=round(prob_pct, 2),
            risk_category=risk_cat,
            top_risk_drivers=risk_drivers_batch[0][:3],
            potential_retention_factors=retention_batch[0][:3],
            methodology_note=(
                "Drivers are model-derived associations computed by perturbing one feature at a time "
                "to the cohort median/mode while holding all other attributes constant."
            ),
            limitations_note=(
                "Trained on synthetic demonstration data. Predicted probabilities reflect statistical "
                "patterns in simulated records rather than validated real-world causal effects and "
                "must not be used to automate employment decisions."
            ),
        )
