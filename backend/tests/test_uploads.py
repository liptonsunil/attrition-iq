"""Integration tests for file upload and dataset switching endpoints."""

from __future__ import annotations

import io
import unittest
from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from main import app
from services.upload import UPLOADS_DIR


class TestUploadsAndDatasets(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()
        cls.created_files: list[str] = []

    @classmethod
    def tearDownClass(cls) -> None:
        for fname in cls.created_files:
            path = UPLOADS_DIR / fname
            if path.exists():
                path.unlink()
        cls.client.post("/datasets/reset")
        cls.client_cm.__exit__(None, None, None)

    def test_default_dataset_is_sample(self) -> None:
        res = self.client.get("/datasets/active")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["is_sample"])
        self.assertEqual(body["active_dataset_name"], "Sample HR Dataset")
        self.assertGreaterEqual(body["row_count"], 1000)

    def test_upload_csv_excel_pdf_word_and_delete(self) -> None:
        # 1. HR-compatible CSV upload + activation + reset
        csv_bytes = (
            "employee_id,department,job_role,job_level,monthly_income,overtime,tenure_years\n"
            "EMP-9001,Sales,Account Executive,Mid,5200,Yes,1.5\n"
            "EMP-9002,Engineering,Software Engineer,Senior,11500,No,4.2\n"
        ).encode("utf-8")
        res_csv = self.client.post(
            "/upload",
            files={"file": ("test_hr_batch.csv", csv_bytes, "text/csv")},
        )
        self.assertEqual(res_csv.status_code, 200, res_csv.text)
        csv_body = res_csv.json()
        self.created_files.append(csv_body["filename"])
        self.assertTrue(csv_body["is_tabular"])
        self.assertTrue(csv_body["hr_compatible"])
        self.assertEqual(csv_body["row_count"], 2)
        self.assertEqual(len(csv_body["preview_rows"]), 2)

        # Activate uploaded HR CSV, confirm metrics update, then switch back to sample data
        res_act = self.client.post(
            "/datasets/activate", json={"filename": csv_body["filename"]}
        )
        self.assertEqual(res_act.status_code, 200, res_act.text)
        self.assertFalse(res_act.json()["is_sample"])
        self.assertEqual(res_act.json()["row_count"], 2)

        res_reset = self.client.post("/datasets/reset")
        self.assertEqual(res_reset.status_code, 200)
        self.assertTrue(res_reset.json()["is_sample"])
        self.assertGreaterEqual(res_reset.json()["row_count"], 1000)

        # 2. Excel (.xlsx) upload and preview
        excel_buf = io.BytesIO()
        pd.DataFrame(
            [{"team": "People Ops", "headcount": 14}, {"team": "Finance", "headcount": 22}]
        ).to_excel(excel_buf, index=False, engine="openpyxl")
        res_xlsx = self.client.post(
            "/upload",
            files={
                "file": (
                    "headcount_summary.xlsx",
                    excel_buf.getvalue(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
        self.assertEqual(res_xlsx.status_code, 200, res_xlsx.text)
        xlsx_body = res_xlsx.json()
        self.created_files.append(xlsx_body["filename"])
        self.assertEqual(xlsx_body["file_type"], "excel")
        self.assertTrue(xlsx_body["is_tabular"])
        self.assertEqual(xlsx_body["row_count"], 2)
        self.assertEqual(xlsx_body["columns"], ["team", "headcount"])

        # 3. PDF upload
        res_pdf = self.client.post(
            "/upload",
            files={"file": ("retention_policy.pdf", b"%PDF-1.4\n%Demo\n", "application/pdf")},
        )
        self.assertEqual(res_pdf.status_code, 200, res_pdf.text)
        pdf_body = res_pdf.json()
        self.created_files.append(pdf_body["filename"])
        self.assertEqual(pdf_body["file_type"], "pdf")
        self.assertFalse(pdf_body["is_tabular"])

        # 4. Word (.docx) upload
        res_docx = self.client.post(
            "/upload",
            files={
                "file": (
                    "hr_review_notes.docx",
                    b"PK\x03\x04demo-docx-bytes",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                )
            },
        )
        self.assertEqual(res_docx.status_code, 200, res_docx.text)
        docx_body = res_docx.json()
        self.created_files.append(docx_body["filename"])
        self.assertEqual(docx_body["file_type"], "word")
        self.assertFalse(docx_body["is_tabular"])

        # 5. List uploaded files
        res_list = self.client.get("/uploads")
        self.assertEqual(res_list.status_code, 200)
        listed_names = {item["filename"] for item in res_list.json()["files"]}
        self.assertTrue(
            {
                csv_body["filename"],
                xlsx_body["filename"],
                pdf_body["filename"],
                docx_body["filename"],
            }.issubset(listed_names)
        )

        # 6. Delete uploaded files
        for fname in list(self.created_files):
            res_del = self.client.delete(f"/uploads/{fname}")
            self.assertEqual(res_del.status_code, 200, res_del.text)
            self.assertFalse(Path(UPLOADS_DIR / fname).exists())
            self.created_files.remove(fname)


if __name__ == "__main__":
    unittest.main()
