"""Run from the repository root with python3 -m unittest test_quick."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile
from unittest.mock import patch
from types import SimpleNamespace

import quick


def tiny(root):
    base = root / "quick"
    base.mkdir()
    ids = ["1", "2", "3", "4"]
    labels, questions, sampling = [], [], []
    with ZipFile(base / "frames.zip", "w") as z:
        for key in ids:
            frames = [f"frames/{key}/{n}.jpg" for n in range(1, 8)]
            hashes = []
            for n, item in enumerate(frames):
                data = f"image{n + 1}".encode()
                hashes.append(hashlib.sha256(data).hexdigest())
                z.writestr(item, data)
            questions.append(dict(id=key, question="How many?", choices=["one", "two", "three"],
                                  prompt="<image>" * 7 + " How many?", frames=frames))
            labels.append(dict(id=key, pair_id=str((int(key) - 1) // 2), domain="Number",
                               condition="conserve" if int(key) % 2 else "non_conserve", answer="A"))
            sampling.append(dict(id=key, sha256=hashes))
    for name, rows in [("questions", questions), ("labels", labels), ("sampling", sampling)]:
        (base / (name + ".jsonl")).write_text("".join(json.dumps(r) + "\n" for r in rows))
    manifest = dict(format="conservation-quick-v1", variant="example", count=4, extension="jpg", release="test",
                    sha256={"quick/" + p.name: quick.digest(p) for p in base.iterdir()})
    (root / "manifest.json").write_text(json.dumps(manifest))


class Tests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        tiny(self.root)
        self.meta, self.rows, self.labels, self.pairs = quick.validate(self.root)

    def score(self, values):
        preds = {str(i): {"prediction": v} for i, v in enumerate(values, 1)}
        return quick.score(self.labels, self.pairs, preds)["overall"]

    def test_score(self):
        self.assertEqual(self.score(["a", "A", " A ", "B"])["average"], 75)
        self.assertEqual(self.score(["a", "A", " A ", "B"])["strict"], 50)
        self.assertEqual(self.score(["A", "B", "C", "A"])["strict"], 0)
        bad = self.score(["A", "A or B", "C"])
        self.assertEqual((bad["invalid"], bad["missing"], bad["average"]), (1, 1, 25))

    def test_download_scope(self):
        calls = []
        hub = SimpleNamespace(snapshot_download=lambda **kw: calls.append(kw))
        with patch.dict("sys.modules", {"huggingface_hub": hub}):
            quick.download(self.root)
            quick.download(self.root, videos=True)
        self.assertEqual(calls[0]["allow_patterns"], ["manifest.json", "quick/*"])
        self.assertEqual(calls[1]["allow_patterns"], ["manifest.json", "quick/*", "videos/*.mp4"])
        for call in calls:
            self.assertEqual(call["repo_type"], "dataset")
            self.assertEqual(call["repo_id"], "grow-ai-like-a-child/ConservationBench")
            self.assertRegex(call["revision"], r"^[a-f0-9]{40}$")

    def test_pair_selection(self):
        self.assertEqual(list(quick.select_pairs(self.rows, self.pairs, 1)), ["1", "2"])
        self.assertEqual(quick.select_pairs(self.rows, self.pairs, None), self.rows)
        for invalid in [0, -1, 3]:
            with self.assertRaises(ValueError):
                quick.select_pairs(self.rows, self.pairs, invalid)

    def test_bad_id(self):
        with self.assertRaises(ValueError):
            quick.score(self.labels, self.pairs, {"9": {"prediction": "A"}})
        path = self.root / "rows.jsonl"
        path.write_text('{"id":"1"}\n' * 2)
        with self.assertRaises(ValueError):
            quick.records(path)

    def test_checksums(self):
        path = self.root / "quick/frames.zip"
        with path.open("ab") as out:
            out.write(b"extra")
        with self.assertRaisesRegex(ValueError, "Checksum"):
            quick.validate(self.root)

    def test_inference_isolated_and_resumable(self):
        calls = []

        def predict(prompt, frames):
            self.assertEqual(prompt.count("<image>"), 7)
            self.assertNotIn("answer", prompt)
            self.assertEqual(frames, [f"image{i}".encode() for i in range(1, 8)])
            calls.append(1)
            return "A"

        args = SimpleNamespace(root=self.root, adapter="example:predict",
                               output=self.root / "predictions.jsonl", run="check")
        with patch.object(quick.importlib, "import_module", return_value=SimpleNamespace(predict=predict)):
            quick.infer(args, self.meta, self.rows)
            quick.infer(args, self.meta, self.rows)
            self.assertEqual(len(calls), 4)
            args.run = "another"
            with self.assertRaises(ValueError):
                quick.infer(args, self.meta, self.rows)


if __name__ == "__main__":
    unittest.main()
