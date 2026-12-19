"""AttritionIQ FastAPI entrypoint."""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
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
from schemas.upload import (
    ActivateDatasetRequest,
    DatasetStatusResponse,
    DeleteUploadResponse,
    UploadResponse,
    UploadsListResponse,
)
from services.analytics import AnalyticsService
from services.prediction import ModelNotTrainedError, PredictionService
from services.simulation import EmployeeNotFoundError, run_simulation
from services.upload import (
    delete_uploaded_file,
    ensure_uploads_dir,
    list_uploaded_files,
    resolve_uploaded_file_path,
    save_uploaded_file,
)

logger = logging.getLogger("attritioniq")
API_VERSION = "1.0.0"

prediction_service = PredictionService()
analytics_service = AnalyticsService(prediction_service)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_uploads_dir()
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


@app.post("/upload", response_model=UploadResponse, tags=["Uploads"])
async def upload_file(file: UploadFile = File(...)) -> UploadResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename was provided.")
    content = await file.read()
    try:
        return save_uploaded_file(file.filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/uploads", response_model=UploadsListResponse, tags=["Uploads"])
def get_uploads() -> UploadsListResponse:
    files = list_uploaded_files()
    return UploadsListResponse(files=files, total=len(files))


@app.delete("/uploads/{filename}", response_model=DeleteUploadResponse, tags=["Uploads"])
def remove_upload(filename: str) -> DeleteUploadResponse:
    try:
        deleted_name = delete_uploaded_file(filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    # If the deleted file was the active dataset, revert cleanly to Sample HR Dataset
    if (
        not analytics_service.active_is_sample
        and analytics_service.active_dataset_name == deleted_name
        and prediction_service.loaded
    ):
        analytics_service.load_dataset()

    return DeleteUploadResponse(
        deleted=True,
        filename=deleted_name,
        message=f"Removed '{deleted_name}' from uploaded files.",
    )


@app.get("/datasets/active", response_model=DatasetStatusResponse, tags=["Datasets"])
def get_active_dataset() -> DatasetStatusResponse:
    _ensure_ready()
    return analytics_service.get_dataset_status()


@app.post("/datasets/activate", response_model=DatasetStatusResponse, tags=["Datasets"])
def activate_dataset(payload: ActivateDatasetRequest) -> DatasetStatusResponse:
    _ensure_ready()
    try:
        target = resolve_uploaded_file_path(payload.filename)
        return analytics_service.load_uploaded_dataset(target, target.name)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/datasets/reset", response_model=DatasetStatusResponse, tags=["Datasets"])
def reset_dataset_to_sample() -> DatasetStatusResponse:
    _ensure_ready()
    analytics_service.load_dataset()
    return analytics_service.get_dataset_status()
