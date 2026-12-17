"""Workforce analytics and roster query service."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Optional

import numpy as np
import pandas as pd

from schemas.employee import (
    ConfusionMatrixMetric,
    DepartmentMetric,
    EmployeeRecord,
    EmployeesResponse,
    MetricsResponse,
    RiskDistributionItem,
)
from services.prediction import DATA_PATH, PredictionService

DEPARTMENTS = [
    "Engineering",
    "Sales",
    "Product",
    "Customer Success",
    "Marketing",
    "Operations",
    "Finance",
]
JOB_LEVELS = ["Junior", "Mid", "Senior", "Lead", "Manager"]


class AnalyticsService:
    """Caches scored workforce dataset and serves aggregated metrics and paginated queries."""

    def __init__(self, prediction_service: PredictionService) -> None:
        self.prediction_service = prediction_service
        self.scored_df: Optional[pd.DataFrame] = None
        self.risk_drivers_cache: dict[str, list] = {}
        self.retention_factors_cache: dict[str, list] = {}

    def load_dataset(self) -> None:
        if not DATA_PATH.exists():
            raise FileNotFoundError(
                f"Dataset not found at '{DATA_PATH}'. Run 'python train_model.py' first."
            )

        df = pd.read_csv(DATA_PATH)
        probs_pct = self.prediction_service.predict_probabilities_pct(df)
        risk_cats = [self.prediction_service.classify_risk(float(p)) for p in probs_pct]

        scored = df.copy()
        scored["predicted_attrition_probability"] = probs_pct
        scored["risk_category"] = risk_cats
        scored["attrition_binary"] = (scored["attrition"] == "Yes").astype(int)
        scored = scored.sort_values(
            by="predicted_attrition_probability", ascending=False
        ).reset_index(drop=True)

        risk_drivers, retention_factors = self.prediction_service.compute_perturbation_drivers_batch(
            scored, scored["predicted_attrition_probability"].to_numpy(), top_k=3
        )

        self.risk_drivers_cache = {
            str(scored.iloc[i]["employee_id"]): risk_drivers[i] for i in range(len(scored))
        }
        self.retention_factors_cache = {
            str(scored.iloc[i]["employee_id"]): retention_factors[i] for i in range(len(scored))
        }
        self.scored_df = scored

    def get_metrics(self) -> MetricsResponse:
        if self.scored_df is None:
            raise RuntimeError("Dataset has not been loaded.")

        df = self.scored_df
        total = int(len(df))
        attrition_count = int(df["attrition_binary"].sum())
        overall_rate = round(float(df["attrition_binary"].mean() * 100), 2)

        counts = df["risk_category"].value_counts().to_dict()
        high_count = int(counts.get("High", 0))
        med_count = int(counts.get("Medium", 0))
        low_count = int(counts.get("Low", 0))

        dept_metrics: list[DepartmentMetric] = []
        for dept, group in df.groupby("department"):
            dept_metrics.append(
                DepartmentMetric(
                    department=str(dept),
                    employee_count=int(len(group)),
                    attrition_count=int(group["attrition_binary"].sum()),
                    attrition_rate_pct=round(float(group["attrition_binary"].mean() * 100), 2),
                    avg_predicted_risk_pct=round(
                        float(group["predicted_attrition_probability"].mean()), 2
                    ),
                    high_risk_count=int((group["risk_category"] == "High").sum()),
                )
            )
        dept_metrics.sort(key=lambda item: item.attrition_rate_pct, reverse=True)

        risk_distribution = [
            RiskDistributionItem(
                category=cat,  # type: ignore[arg-type]
                count=int(counts.get(cat, 0)),
                percentage=round(float(counts.get(cat, 0)) / total * 100, 1) if total else 0.0,
            )
            for cat in ["Low", "Medium", "High"]
        ]

        meta = self.prediction_service.metadata
        selected_metrics = meta.get("selected_metrics", {})
        cm = selected_metrics.get("confusion_matrix", {"tn": 0, "fp": 0, "fn": 0, "tp": 0})

        return MetricsResponse(
            overall_attrition_rate_pct=overall_rate,
            total_employees=total,
            attrition_count=attrition_count,
            high_risk_count=high_count,
            medium_risk_count=med_count,
            low_risk_count=low_count,
            avg_predicted_risk_pct=round(float(df["predicted_attrition_probability"].mean()), 2),
            attrition_by_department=dept_metrics,
            risk_distribution=risk_distribution,
            selected_model=meta.get("selected_model_display", "Logistic Regression"),
            accuracy=float(selected_metrics.get("accuracy", 0.0)),
            precision=float(selected_metrics.get("precision", 0.0)),
            recall=float(selected_metrics.get("recall", 0.0)),
            f1_score=float(selected_metrics.get("f1_score", 0.0)),
            roc_auc=float(selected_metrics.get("roc_auc", 0.0)),
            confusion_matrix=ConfusionMatrixMetric(**cm),
            model_comparison=meta.get("model_comparison", {}),
            departments=DEPARTMENTS,
            job_levels=JOB_LEVELS,
            dataset_notice=meta.get(
                "dataset_notice",
                "Synthetic demonstration data; not real employee records.",
            ),
        )

    def get_employees(
        self,
        department: Optional[str] = None,
        risk_category: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 25,
    ) -> EmployeesResponse:
        if self.scored_df is None:
            raise RuntimeError("Dataset has not been loaded.")

        filtered = self.scored_df

        if department and department.lower() != "all":
            filtered = filtered[filtered["department"] == department]

        if risk_category and risk_category.lower() != "all":
            filtered = filtered[filtered["risk_category"] == risk_category]

        if search and search.strip():
            q = search.strip().lower()
            filtered = filtered[
                filtered["employee_id"].str.lower().str.contains(q, na=False)
                | filtered["department"].str.lower().str.contains(q, na=False)
                | filtered["job_role"].str.lower().str.contains(q, na=False)
                | filtered["job_level"].str.lower().str.contains(q, na=False)
            ]

        total = int(len(filtered))
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        safe_page = min(page, total_pages)
        start = (safe_page - 1) * page_size
        end = start + page_size
        page_df = filtered.iloc[start:end]

        records: list[EmployeeRecord] = []
        for _, row in page_df.iterrows():
            emp_id = str(row["employee_id"])
            records.append(
                EmployeeRecord(
                    employee_id=emp_id,
                    department=str(row["department"]),
                    job_role=str(row["job_role"]),
                    job_level=str(row["job_level"]),
                    tenure_years=float(row["tenure_years"]),
                    monthly_income=int(row["monthly_income"]),
                    overtime=str(row["overtime"]),  # type: ignore[arg-type]
                    work_life_balance=int(row["work_life_balance"]),
                    job_satisfaction=int(row["job_satisfaction"]),
                    environment_satisfaction=int(row["environment_satisfaction"]),
                    distance_from_home=int(row["distance_from_home"]),
                    remote_days_per_week=int(row["remote_days_per_week"]),
                    years_since_last_promotion=float(row["years_since_last_promotion"]),
                    training_hours=int(row["training_hours"]),
                    manager_rating=int(row["manager_rating"]),
                    years_in_current_role=float(row["years_in_current_role"]),
                    predicted_attrition_probability=float(row["predicted_attrition_probability"]),
                    risk_category=str(row["risk_category"]),  # type: ignore[arg-type]
                    top_risk_drivers=self.risk_drivers_cache.get(emp_id, []),
                    potential_retention_factors=self.retention_factors_cache.get(emp_id, []),
                )
            )

        return EmployeesResponse(
            total=total,
            page=safe_page,
            page_size=page_size,
            total_pages=total_pages,
            employees=records,
        )
