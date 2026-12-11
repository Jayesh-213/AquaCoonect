# ml-service/tests/test_priority_model.py
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    import flask  # noqa: F401
    import sklearn  # noqa: F401
    HAS_ML_DEPS = True
except ImportError:
    HAS_ML_DEPS = False


@unittest.skipUnless(HAS_ML_DEPS, "ML Python dependencies (flask/scikit-learn) not installed in host Python")
class PriorityModelTests(unittest.TestCase):
    def test_risk_levels(self):
        from api.routes import get_risk_level

        self.assertEqual(get_risk_level(90), "CRITICAL")
        self.assertEqual(get_risk_level(70), "HIGH")
        self.assertEqual(get_risk_level(45), "MEDIUM")
        self.assertEqual(get_risk_level(25), "LOW")
        self.assertEqual(get_risk_level(10), "MINOR")

    def test_scorer_produces_bounded_score_and_explanation(self):
        from priority_model import PriorityScorer

        scorer = PriorityScorer()
        features = {
            "issue_type": "contamination",
            "soil_type": "black_cotton",
            "rainfall": 30.0,
            "wind_speed": 10.0,
            "temperature": 28.0,
            "humidity": 80,
            "elevation": 495.0,
            "proximity_to_water": 200.0,
            "population_density": 6500,
            "time_since_last_rain": 12,
        }
        score = scorer.calculate_hazard_score(features)
        self.assertGreaterEqual(score, 1)
        self.assertLessEqual(score, 100)

        reasons = scorer.explain_risk_factors(features)
        self.assertTrue(len(reasons) >= 1)


if __name__ == "__main__":
    unittest.main()
