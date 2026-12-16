"""Recompute ConservationBench summary statistics from arXiv v2 Tables 5–6.

Use Python 3.10+. Run python3 reproduce.py or supply a saved copy of the
arXiv HTML as the sole argument. No benchmark inputs or inference are needed.
"""
import argparse
import json
import math
import statistics
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen

PAPER = "https://arxiv.org/html/2603.07109v2"


class PublishedTables(HTMLParser):
    """Read only the two model tables. Ignore nested formatting inside cells."""

    def __init__(self):
        super().__init__()
        self.active = False
        self.cell = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        if tag == "figure":
            self.active = dict(attrs).get("id") in ("A8.T5", "A8.T6")
        if self.active:
            if tag == "tr":
                self.row = []
            elif tag in ("td", "th"):
                self.cell = []

    def handle_data(self, text):
        if self.cell is not None:
            self.cell.append(text)

    def handle_endtag(self, tag):
        if not self.active:
            return
        if tag in ("td", "th"):
            self.row.append("".join(self.cell).strip())
            self.cell = None
        elif tag == "tr" and self.row and self.row[0] != "Rank":
            rank, name, *cells = self.row
            scores = [float(x) for x in cells]
            if int(rank) != len(self.rows) or len(scores) != 4 or not all(0 <= x <= 100 for x in scores):
                raise ValueError(f"Unexpected row {rank} in the published tables")
            self.rows.append([name, *scores])
        elif tag == "figure":
            self.active = False


def summarize(html):
    tables = PublishedTables()
    tables.feed(html)
    tables.close()
    if len(tables.rows) != 113 or tables.rows[0][0] != "Human Baseline":
        raise ValueError("Expected a human baseline and 112 models in Appendix H")
    human, *models = tables.rows
    if len({row[0] for row in models}) != 112:
        raise ValueError("Duplicate model names in Appendix H")
    # The two task types carry equal weight. Allow rounding of both inputs
    # and the reported mean to two decimal places.
    for name, same, changed, average, strict in tables.rows:
        if not math.isclose((same + changed) / 2, average, abs_tol=0.010001):
            raise ValueError(f"Unexpected average for {name}")
    best = max(models, key=lambda r: r[3])
    below = sum(row[4] < 10 for row in models)
    r = statistics.correlation([row[1] for row in models], [row[2] for row in models])
    print(f"Highest average: {best[0]} ({best[3]:.2f}%, strict pair {best[4]:.2f}%)")
    print(f"Human baseline: {human[3]:.2f}% average, {human[4]:.2f}% strict pair")
    print(f"Strict pair below 10%: {below}/{len(models)} models ({100*below/len(models):.1f}%)")
    print(f"Conserving vs. control accuracy: Pearson r = {r:.3f}")
    return tables.rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", nargs="?", type=Path, help="local arXiv v2 HTML file for offline use")
    args = parser.parse_args()
    if args.html:
        text = args.html.read_text(encoding="utf-8")
    else:
        with urlopen(PAPER, timeout=30) as response:
            text = response.read().decode("utf-8")
    rows = summarize(text)
    # Inside the website checkout, also compare the public leaderboard.
    leaderboard = Path(__file__).with_name("results.js")
    if leaderboard.exists():
        local = [json.loads(line.strip().removesuffix(",")) for line in
                 leaderboard.read_text(encoding="utf-8").splitlines() if line.strip().startswith("[")]
        if local != rows:
            raise ValueError("The website leaderboard differs from arXiv v2 Tables 5–6")
        print("Verified 113 rows against results.js")
