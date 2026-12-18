"""Offline tests for the paper score workflow. The historical script stays unchanged."""
import csv
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from reproduce import check_leaderboard

SCRIPT = Path(__file__).with_name("aggregate.py")


class PaperReplayTests(unittest.TestCase):
    def test_original_script(self):
        self.assertEqual(hashlib.sha256(SCRIPT.read_bytes()).hexdigest(),
                         "2dda64c2d682a7ba16dc58e395f0d21817e005b30cca89b3b3f37a43087d2745")

    def test_paper_scores(self):
        scores = SCRIPT.with_name("scores.csv.gz")
        self.assertEqual(hashlib.sha256(scores.read_bytes()).hexdigest(),
                         "94cdebff28902daab7624418e8277430fe4fd2bd40220b156f728507e5185dcd")
        rows = [json.loads(line.strip().removesuffix(","))
                for line in SCRIPT.with_name("results.js").read_text(encoding="utf-8").splitlines()
                if line.strip().startswith("[")]
        self.assertEqual(len(rows), 113)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            script = shutil.copyfile(SCRIPT, root / SCRIPT.name)
            shutil.copyfile(scores, root / scores.name)
            subprocess.run([sys.executable, "-I", "-S", str(script)], check=True, capture_output=True)
            check_leaderboard(root / "leaderboard.csv", rows)

    def test_paired_scores_and_table_check(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            script = shutil.copyfile(SCRIPT, root / "aggregate.py")
            with gzip.open(root / "scores.csv.gz", "wt", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(["trial_id", "partial", "perfect"])
                # Only pairs with an answer on both sides count toward strict.
                for i in range(23040):
                    value = {0: 1, 1: 0, 11520: 1, 11522: 1}.get(i)
                    writer.writerow([i + 1, value, 1])
            subprocess.run([sys.executable, "-I", "-S", str(script)], check=True, capture_output=True)
            output = root / "leaderboard.csv"
            expected = [["Human Baseline"], ["perfect", 100, 100, 100, 100],
                        ["partial", 50, 100, 75, 100]]
            check_leaderboard(output, expected)
            with self.assertRaisesRegex(ValueError, "rank 1"):
                check_leaderboard(output, [expected[0], expected[2], expected[1]])
            with self.assertRaisesRegex(ValueError, "model rows"):
                check_leaderboard(output, expected[:-1])
            expected[2][-1] = 99.99
            with self.assertRaisesRegex(ValueError, "rank 2"):
                check_leaderboard(output, expected)


if __name__ == "__main__":
    unittest.main()
