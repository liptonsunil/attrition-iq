"""Unit tests for the prediction and retention simulation services."""

from __future__ import annotations

import unittest

import pandas as pd

from schemas.employee import EmployeeAttributes, RetentionInterventions, SimulateRequest
from services.analytics import AnalyticsService
from services.prediction import PredictionService
from services.simulation import EmployeeNotFoundError, run_simulation


class TestPredictionAndSimulation(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.prediction_service = PredictionService()
        cls.prediction_service.load()
        cls.analytics_service = AnalyticsService(cls.prediction_service)
        cls.analytics_service.load_dataset()

    def test_risk_classification_thresholds(self) -> None:
        self.assertEqual(PredictionService.classify_risk(0.0), "Low")
        self.assertEqual(PredictionService.classify_risk(29.99), "Low")
        self.assertEqual(PredictionService.classify_risk(30.0), "Medium")
        self.assertEqual(PredictionService.classify_risk(59.99), "Medium")
        self.assertEqual(PredictionService.classify_risk(60.0), "High")
        self.assertEqual(PredictionService.classify_risk(95.5), "High")

    def test_predict_single_returns_percentage_and_perturbation_drivers(self) -> None:
        attrs = EmployeeAttributes(
            department="Sales",
            job_role="Account Executive",
            job_level="Junior",
            age=26,
            tenure_years=1.0,
            monthly_income=4200,
            overtime="Yes",
            work_life_balance=1,
            job_satisfaction=1,
            environment_satisfaction=2,
            distance_from_home=32,
            remote_days_per_week=0,
            years_since_last_promotion=2.0,
            training_hours=12,
            manager_rating=2,
            years_in_current_role=1.0,
        )
        res = self.prediction_service.predict_single(attrs)
        self.assertGreaterEqual(res.predicted_attrition_probability, 0.0)
        self.assertLessEqual(res.predicted_attrition_probability, 100.0)
        self.assertEqual(res.risk_category, "High")
        self.assertGreater(len(res.top_risk_drivers), 0)
        self.assertIn("perturbing one feature", res.methodology_note)

    def test_sanitize_handles_missing_and_invalid_values(self) -> None:
        df = pd.DataFrame([{"department": "Engineering", "monthly_income": "invalid", "overtime": None}])
        probs = self.prediction_service.predict_probabilities_pct(df)
        self.assertEqual(len(probs), 1)
        self.assertGreaterEqual(float(probs[0]), 0.0)
        self.assertLessEqual(float(probs[0]), 100.0)

    def test_simulation_re_runs_model_and_updates_attributes(self) -> None:
        top_emp_id = str(self.analytics_service.scored_df.iloc[0]["employee_id"])
        req = SimulateRequest(
            employee_id=top_emp_id,
            interventions=RetentionInterventions(
                salary_increase_pct=20.0,
                overtime_reduced=True,
                promotion=True,
                remote_days_added=2,
            ),
        )
        res = run_simulation(req, self.prediction_service, self.analytics_service.scored_df)
        self.assertEqual(res.employee_id, top_emp_id)
        self.assertLess(res.simulated_probability, res.baseline_probability)
        self.assertAlmostEqual(
            res.absolute_probability_point_difference,
            round(res.simulated_probability - res.baseline_probability, 2),
            places=2,
        )
        self.assertGreater(
            res.modified_attributes["monthly_income"],
            res.baseline_attributes["monthly_income"],
        )

    def test_simulation_missing_employee_raises(self) -> None:
        req = SimulateRequest(employee_id="EMP-999999")
        with self.assertRaises(EmployeeNotFoundError):
            run_simulation(req, self.prediction_service, self.analytics_service.scored_df)


if __name__ == "__main__":
    unittest.main()
