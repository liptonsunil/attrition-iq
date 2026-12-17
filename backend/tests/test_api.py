"""Integration tests for FastAPI endpoints."""

from __future__ import annotations

import unittest

from fastapi.testclient import TestClient

from main import app


class TestAttritionIQAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client_cm.__exit__(None, None, None)

    def test_health_endpoint(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertTrue(body["model_loaded"])
        self.assertTrue(body["dataset_loaded"])
        self.assertEqual(body["api_version"], "1.0.0")

    def test_metrics_endpoint(self) -> None:
        res = self.client.get("/metrics")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertGreater(body["total_employees"], 999)
        self.assertIn("roc_auc", body)
        self.assertGreater(len(body["attrition_by_department"]), 0)
        self.assertEqual(len(body["risk_distribution"]), 3)

    def test_employees_filtering_sorting_and_pagination(self) -> None:
        res = self.client.get("/employees?page=1&page_size=10")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body["employees"]), 10)
        probs = [e["predicted_attrition_probability"] for e in body["employees"]]
        self.assertEqual(probs, sorted(probs, reverse=True))

        res_high = self.client.get("/employees?risk_category=High&page_size=5")
        self.assertEqual(res_high.status_code, 200)
        for emp in res_high.json()["employees"]:
            self.assertEqual(emp["risk_category"], "High")
            self.assertGreaterEqual(emp["predicted_attrition_probability"], 60.0)

        res_invalid = self.client.get("/employees?risk_category=Extreme")
        self.assertEqual(res_invalid.status_code, 400)

    def test_predict_endpoint_and_validation(self) -> None:
        payload = {
            "department": "Customer Success",
            "job_role": "Customer Success Mgr",
            "job_level": "Mid",
            "age": 29,
            "tenure_years": 1.5,
            "monthly_income": 5400,
            "overtime": "Yes",
            "work_life_balance": 2,
            "job_satisfaction": 2,
            "environment_satisfaction": 2,
            "distance_from_home": 22,
            "remote_days_per_week": 1,
            "years_since_last_promotion": 2.5,
            "training_hours": 18,
            "manager_rating": 2,
            "years_in_current_role": 1.5,
        }
        res = self.client.post("/predict", json=payload)
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn(body["risk_category"], {"Low", "Medium", "High"})
        self.assertIn("limitations_note", body)

        bad = dict(payload, work_life_balance=99)
        res_bad = self.client.post("/predict", json=bad)
        self.assertEqual(res_bad.status_code, 422)

    def test_simulate_endpoint_and_validation(self) -> None:
        top_emp = self.client.get("/employees?page=1&page_size=1").json()["employees"][0]
        res = self.client.post(
            "/simulate",
            json={
                "employee_id": top_emp["employee_id"],
                "interventions": {
                    "salary_increase_pct": 15,
                    "overtime_reduced": True,
                    "promotion": True,
                    "remote_days_added": 2,
                },
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertLess(body["simulated_probability"], body["baseline_probability"])
        self.assertIn("hypothetical model scenario", body["disclaimer"].lower())

        res_404 = self.client.post(
            "/simulate",
            json={"employee_id": "EMP-DOES-NOT-EXIST", "interventions": {}},
        )
        self.assertEqual(res_404.status_code, 404)

        res_422 = self.client.post(
            "/simulate",
            json={"employee_id": top_emp["employee_id"], "interventions": {"salary_increase_pct": 999}},
        )
        self.assertEqual(res_422.status_code, 422)


if __name__ == "__main__":
    unittest.main()
