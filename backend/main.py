"""AttritionIQ FastAPI entrypoint."""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from schemas.employee import (
    EmployeeAttributes,
    EmployeesResponse,
    HealthResponse,
    MetricsResponse,
    PredictResponse,
    SimulateRequest,
    SimulateResponse,
)
from services.analytics import AnalyticsService
from services.prediction import ModelNotTrainedError, PredictionService
from services.simulation import EmployeeNotFoundError, run_simulation

logger = logging.getLogger("attritioniq")
API_VERSION = "1.0.0"

prediction_service = PredictionService()
analytics_service = AnalyticsService(prediction_service)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        prediction_service.load()
        analytics_service.load_dataset()
    except (ModelNotTrainedError, FileNotFoundError) as exc:
        # Do not silently train at startup; surface clear error via /health and 503 handlers
        logger.error("Startup artifact load failed: %s", exc)
    yield


app = FastAPI(
    title="AttritionIQ API",
    description=(
        "Employee Attrition Prediction & Retention Simulation Platform. "
        "Uses synthetic HR demonstration data and a Scikit-learn pipeline."
    ),
    version=API_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
if raw_origins == "*" or not raw_origins:
    allowed_origins = ["*"]
    allow_credentials = False
else:
    allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _ensure_ready() -> None:
    if not prediction_service.loaded or analytics_service.scored_df is None:
        detail = prediction_service.load_error or (
            "Model artifacts are not loaded. Run 'python train_model.py' in the backend directory."
        )
        raise HTTPException(status_code=503, detail=detail)


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    ready = prediction_service.loaded and analytics_service.scored_df is not None
    return HealthResponse(
        status="ok" if ready else "degraded",
        model_loaded=prediction_service.loaded,
        dataset_loaded=analytics_service.scored_df is not None,
        api_version=API_VERSION,
        message=None if ready else prediction_service.load_error,
    )


@app.get("/metrics", response_model=MetricsResponse, tags=["Analytics"])
def get_metrics() -> MetricsResponse:
    _ensure_ready()
    return analytics_service.get_metrics()


@app.get("/employees", response_model=EmployeesResponse, tags=["Roster"])
def get_employees(
    department: Optional[str] = Query(default=None, description="Filter by department name"),
    risk_category: Optional[str] = Query(
        default=None, description="Filter by risk category: Low, Medium, or High"
    ),
    search: Optional[str] = Query(default=None, description="Search by employee ID, role, or department"),
    page: int = Query(default=1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(default=25, ge=1, le=200, description="Records per page"),
) -> EmployeesResponse:
    _ensure_ready()
    if risk_category and risk_category not in {"All", "Low", "Medium", "High"}:
        raise HTTPException(
            status_code=400,
            detail="Invalid risk_category. Must be one of: All, Low, Medium, High.",
        )
    return analytics_service.get_employees(
        department=department,
        risk_category=risk_category,
        search=search,
        page=page,
        page_size=page_size,
    )


@app.post("/predict", response_model=PredictResponse, tags=["Prediction"])
def predict_attrition(payload: EmployeeAttributes) -> PredictResponse:
    _ensure_ready()
    return prediction_service.predict_single(payload)


@app.post("/simulate", response_model=SimulateResponse, tags=["Simulation"])
def simulate_retention(payload: SimulateRequest) -> SimulateResponse:
    _ensure_ready()
    try:
        return run_simulation(
            request=payload,
            prediction_service=prediction_service,
            employees_df=analytics_service.scored_df,
        )
    except EmployeeNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
