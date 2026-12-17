"""Pydantic schemas for AttritionIQ API requests and responses."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

RiskCategory = Literal["Low", "Medium", "High"]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    dataset_loaded: bool
    api_version: str
    message: Optional[str] = None


class EmployeeAttributes(BaseModel):
    department: str = Field(default="Engineering", min_length=1, max_length=64)
    job_role: str = Field(default="Software Engineer", min_length=1, max_length=64)
    job_level: str = Field(default="Mid", min_length=1, max_length=32)
    age: int = Field(default=31, ge=18, le=75)
    tenure_years: float = Field(default=2.5, ge=0.0, le=45.0)
    monthly_income: float = Field(default=7500.0, ge=1500.0, le=100000.0)
    overtime: Literal["Yes", "No"] = Field(default="No")
    work_life_balance: int = Field(default=3, ge=1, le=4)
    job_satisfaction: int = Field(default=3, ge=1, le=4)
    environment_satisfaction: int = Field(default=3, ge=1, le=4)
    distance_from_home: int = Field(default=12, ge=0, le=150)
    remote_days_per_week: int = Field(default=2, ge=0, le=5)
    years_since_last_promotion: float = Field(default=1.5, ge=0.0, le=30.0)
    training_hours: int = Field(default=28, ge=0, le=300)
    manager_rating: int = Field(default=3, ge=1, le=5)
    years_in_current_role: float = Field(default=1.8, ge=0.0, le=40.0)


class RiskDriver(BaseModel):
    feature: str
    label: str
    current_value: str
    reference_value: str
    probability_impact_pct: float
    direction: Literal["risk", "retention"]
    description: str


class PredictResponse(BaseModel):
    predicted_attrition_probability: float
    risk_category: RiskCategory
    top_risk_drivers: list[RiskDriver]
    potential_retention_factors: list[RiskDriver]
    methodology_note: str
    limitations_note: str


class RetentionInterventions(BaseModel):
    salary_increase_pct: float = Field(default=0.0, ge=0.0, le=50.0)
    overtime_reduced: bool = Field(default=False)
    promotion: bool = Field(default=False)
    remote_days_added: int = Field(default=0, ge=0, le=5)


class SimulateRequest(BaseModel):
    employee_id: Optional[str] = Field(default=None)
    employee: Optional[EmployeeAttributes] = Field(default=None)
    interventions: RetentionInterventions = Field(default_factory=RetentionInterventions)


class SimulateResponse(BaseModel):
    employee_id: str
    department: str
    job_role: str
    baseline_probability: float
    simulated_probability: float
    absolute_probability_point_difference: float
    percentage_point_change: float
    direction_of_change: Literal["decreased", "increased", "unchanged"]
    baseline_risk_category: RiskCategory
    simulated_risk_category: RiskCategory
    baseline_attributes: dict
    modified_attributes: dict
    applied_interventions: list[str]
    disclaimer: str


class EmployeeRecord(BaseModel):
    employee_id: str
    department: str
    job_role: str
    job_level: str
    tenure_years: float
    monthly_income: int
    overtime: Literal["Yes", "No"]
    work_life_balance: int
    job_satisfaction: int
    environment_satisfaction: int
    distance_from_home: int
    remote_days_per_week: int
    years_since_last_promotion: float
    training_hours: int
    manager_rating: int
    years_in_current_role: float
    predicted_attrition_probability: float
    risk_category: RiskCategory
    top_risk_drivers: list[RiskDriver]
    potential_retention_factors: list[RiskDriver]


class EmployeesResponse(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int
    employees: list[EmployeeRecord]


class DepartmentMetric(BaseModel):
    department: str
    employee_count: int
    attrition_count: int
    attrition_rate_pct: float
    avg_predicted_risk_pct: float
    high_risk_count: int


class RiskDistributionItem(BaseModel):
    category: RiskCategory
    count: int
    percentage: float


class ConfusionMatrixMetric(BaseModel):
    tn: int
    fp: int
    fn: int
    tp: int


class MetricsResponse(BaseModel):
    overall_attrition_rate_pct: float
    total_employees: int
    attrition_count: int
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    avg_predicted_risk_pct: float
    attrition_by_department: list[DepartmentMetric]
    risk_distribution: list[RiskDistributionItem]
    selected_model: str
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    roc_auc: float
    confusion_matrix: ConfusionMatrixMetric
    model_comparison: dict
    departments: list[str]
    job_levels: list[str]
    dataset_notice: str
