import unittest

from src.decision import route


class RoutingRegressionTests(unittest.TestCase):
    def test_accentless_input_and_wording(self):
        pairs = [("Cam yikama sivisi nerede?", "cam-suyu"),
                 ("Camı silen lastik çizgi bırakıyor", "silecek"),
                 ("Z-rot ne işe yarıyor?", "rot")]
        for question, expected in pairs:
            with self.subTest(question=question):
                self.assertEqual(route(question)["clip_id"], expected)

    def test_competing_independent_topics_require_clarification(self):
        result = route("Akü mü sigorta mı?", lambda _: self.fail("model was called"))
        self.assertEqual(result["clip_id"], "yardim")
        self.assertEqual(result["layer"], "fallback")

    def test_oil_dipstick_description_matches_without_a_model(self):
        for question in ("Kaputun altında halkasından tutup çektiğim metal çubuk neyi ölçüyor?",
                         "Kaputun altındaki halkalı çubuk ne işe yarar?",
                         "Halkalı metal çubuk neyi ölçüyor?"):
            with self.subTest(question=question):
                result = route(question, lambda _: self.fail("a clear description called the model"))
                self.assertEqual(result["clip_id"], "yag")
                self.assertEqual(result["layer"], "keyword")
        self.assertTrue(route("Metal çubuk ne işe yarıyor?")["fallback"])

    def test_model_extra_content_is_rejected(self):
        result = route("Katalogda doğrudan eşleşmeyen bir soru",
                       lambda _: {"clip_id": "silecek", "answer": "Yeni içerik"})
        self.assertEqual(result["clip_id"], "yardim")
        self.assertNotIn("answer", result)

    def test_off_topic_never_calls_model(self):
        result = route("Kek tarifi ver", lambda _: self.fail("model was called"))
        self.assertTrue(result["fallback"])

    def test_overlapping_warning_terms_choose_warning_clip(self):
        self.assertEqual(route("Lastik basıncı uyarı ışığı ne işe yarar?")["clip_id"], "tpms")
        self.assertEqual(route("Akü işareti neden yanar?")["clip_id"], "sarj")
