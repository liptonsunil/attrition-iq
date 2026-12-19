"""Pydantic schemas for file uploads and dataset status."""

from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel

FileCategory = Literal["csv", "excel", "word", "pdf", "document"]


class UploadedFileInfo(BaseModel):
    filename: str
    file_type: FileCategory
    extension: str
    size_bytes: int
    uploaded_at: str
    is_tabular: bool
    row_count: Optional[int] = None
    columns: list[str] = []
    hr_compatible: bool = False


class UploadResponse(UploadedFileInfo):
    message: str
    preview_rows: list[dict[str, Any]] = []
    parse_note: Optional[str] = None


class UploadsListResponse(BaseModel):
    files: list[UploadedFileInfo]
    total: int


class DeleteUploadResponse(BaseModel):
    deleted: bool
    filename: str
    message: str


class DatasetStatusResponse(BaseModel):
    active_dataset_name: str
    is_sample: bool
    row_count: int
    source_label: str


class ActivateDatasetRequest(BaseModel):
    filename: str
