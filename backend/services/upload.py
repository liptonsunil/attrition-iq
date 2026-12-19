"""File upload storage and tabular preview service."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import pandas as pd

from schemas.upload import FileCategory, UploadedFileInfo, UploadResponse

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOADS_DIR = BASE_DIR / "uploads"
MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MB safety guard

TABULAR_EXTENSIONS = {".csv", ".xlsx", ".xls"}
EXCEL_EXTENSIONS = {".xlsx", ".xls"}
WORD_EXTENSIONS = {".docx", ".doc"}

# Core HR attributes required to score employees with the trained model
CORE_HR_COLUMNS = {
    "department",
    "job_role",
    "job_level",
    "monthly_income",
    "overtime",
    "tenure_years",
}


def ensure_uploads_dir() -> Path:
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    return UPLOADS_DIR


def sanitize_filename(original_name: str) -> str:
    """Strip path components and unsafe characters to prevent path traversal."""
    base = Path(original_name or "").name.strip()
    if not base or base in {".", ".."}:
        raise ValueError("Invalid file name.")
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    cleaned = cleaned.lstrip(".")
    if not cleaned:
        raise ValueError("Invalid file name.")
    return cleaned


def detect_file_type(extension: str) -> FileCategory:
    ext = extension.lower()
    if ext == ".csv":
        return "csv"
    if ext in EXCEL_EXTENSIONS:
        return "excel"
    if ext in WORD_EXTENSIONS:
        return "word"
    if ext == ".pdf":
        return "pdf"
    return "document"


def read_tabular_dataframe(file_path: Path) -> pd.DataFrame:
    """Read CSV or Excel into a DataFrame cleanly."""
    ext = file_path.suffix.lower()
    if ext == ".csv":
        try:
            return pd.read_csv(file_path, encoding="utf-8")
        except UnicodeDecodeError:
            return pd.read_csv(file_path, encoding="latin-1")
    if ext == ".xlsx":
        return pd.read_excel(file_path, engine="openpyxl")
    if ext == ".xls":
        try:
            return pd.read_excel(file_path)
        except Exception as exc:
            raise ValueError(
                "Legacy binary .xls files require conversion to .xlsx or .csv for preview."
            ) from exc
    raise ValueError(f"Unsupported tabular extension: {ext}")


def _to_json_safe(value: Any) -> Any:
    if pd.isna(value):
        return None
    if hasattr(value, "item"):
        return value.item()
    if isinstance(value, pd.Timestamp):
        return value.isoformat()
    return value


def extract_tabular_metadata(
    file_path: Path, max_preview_rows: int = 8
) -> tuple[Optional[int], list[str], list[dict[str, Any]], bool, Optional[str]]:
    """Parse tabular file metadata and preview rows safely."""
    ext = file_path.suffix.lower()
    if ext not in TABULAR_EXTENSIONS:
        return None, [], [], False, None

    try:
        df = read_tabular_dataframe(file_path)
    except Exception as exc:
        return None, [], [], False, str(exc)

    columns = [str(c) for c in df.columns.tolist()]
    row_count = int(len(df))
    preview_df = df.head(max_preview_rows)
    preview_rows: list[dict[str, Any]] = []
    for _, row in preview_df.iterrows():
        preview_rows.append(
            {str(col): _to_json_safe(row[col]) for col in df.columns}
        )

    normalized_cols = {c.strip().lower() for c in columns}
    hr_compatible = CORE_HR_COLUMNS.issubset(normalized_cols)
    return row_count, columns, preview_rows, hr_compatible, None


def save_uploaded_file(original_filename: str, content: bytes) -> UploadResponse:
    """Persist an uploaded file to backend/uploads/ and return metadata + preview."""
    if not content:
        raise ValueError("The uploaded file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise ValueError("File exceeds the 25 MB upload limit.")

    uploads_dir = ensure_uploads_dir()
    safe_name = sanitize_filename(original_filename)
    dest_path = (uploads_dir / safe_name).resolve()

    if dest_path.parent != uploads_dir.resolve():
        raise ValueError("Invalid target file path.")

    dest_path.write_bytes(content)

    ext = dest_path.suffix.lower()
    file_type = detect_file_type(ext)
    is_tabular = ext in TABULAR_EXTENSIONS
    row_count, columns, preview_rows, hr_compatible, parse_note = (
        extract_tabular_metadata(dest_path)
        if is_tabular
        else (None, [], [], False, None)
    )

    stat = dest_path.stat()
    uploaded_at = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()

    message = (
        f"Uploaded '{safe_name}' ({row_count} rows, {len(columns)} columns)."
        if is_tabular and row_count is not None
        else f"Uploaded '{safe_name}' successfully."
    )

    return UploadResponse(
        filename=safe_name,
        file_type=file_type,
        extension=ext or ".bin",
        size_bytes=int(stat.st_size),
        uploaded_at=uploaded_at,
        is_tabular=is_tabular,
        row_count=row_count,
        columns=columns,
        hr_compatible=hr_compatible,
        preview_rows=preview_rows,
        parse_note=parse_note,
        message=message,
    )


def list_uploaded_files() -> list[UploadedFileInfo]:
    """List files currently saved in backend/uploads/."""
    uploads_dir = ensure_uploads_dir()
    items: list[UploadedFileInfo] = []

    for path in uploads_dir.iterdir():
        if not path.is_file() or path.name.startswith("."):
            continue
        ext = path.suffix.lower()
        file_type = detect_file_type(ext)
        is_tabular = ext in TABULAR_EXTENSIONS
        row_count: Optional[int] = None
        columns: list[str] = []
        hr_compatible = False

        if is_tabular:
            row_count, columns, _, hr_compatible, _ = extract_tabular_metadata(
                path, max_preview_rows=0
            )

        stat = path.stat()
        items.append(
            UploadedFileInfo(
                filename=path.name,
                file_type=file_type,
                extension=ext or ".bin",
                size_bytes=int(stat.st_size),
                uploaded_at=datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
                is_tabular=is_tabular,
                row_count=row_count,
                columns=columns,
                hr_compatible=hr_compatible,
            )
        )

    items.sort(key=lambda item: item.uploaded_at, reverse=True)
    return items


def resolve_uploaded_file_path(filename: str) -> Path:
    uploads_dir = ensure_uploads_dir().resolve()
    safe_name = sanitize_filename(filename)
    target = (uploads_dir / safe_name).resolve()
    if target.parent != uploads_dir or not target.exists() or not target.is_file():
        raise FileNotFoundError(f"Uploaded file '{safe_name}' was not found.")
    return target


def delete_uploaded_file(filename: str) -> str:
    target = resolve_uploaded_file_path(filename)
    name = target.name
    target.unlink()
    return name
