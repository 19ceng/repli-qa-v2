import unittest
from unittest.mock import Mock

from app import app
from router import route


class Odev9ContractTests(unittest.TestCase):
    def test_unknown_clip_uses_fallback_contract(self):
        selector = Mock(return_value={"clip_id": "OUTSIDE", "confidence": .99})
        result = route("çekim", selector)
        selector.assert_called_once()
        self.assertEqual((result["clip_id"], result["fallback"], result.get("layer")),
                         ("FALLBACK_01", True, "fallback"))

    def test_blank_skips_model_and_records_fallback_layer(self):
        selector = Mock(side_effect=AssertionError("blank input called the model"))
        result = route(" \t ", selector)
        selector.assert_not_called()
        self.assertEqual((result["fallback"], result.get("layer")), (True, "fallback"))
        self.assertGreaterEqual(result["latency_ms"], 0)

    def test_public_result_only_references_catalog_content(self):
        data = app.test_client().post("/api/route", json={"question": "kara delik"}).get_json()
        self.assertEqual(set(data), {
            "clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"
        })
        page = app.test_client().get("/").get_data(as_text=True)
        self.assertIn(f'"clip_id": "{data["clip_id"]}"', page)


if __name__ == "__main__":
    unittest.main()
