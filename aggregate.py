"""Build leaderboard.csv for ConservationBench from the per-trial scores.  Standard library only.

    python3 aggregate.py

Trials 1-11520 are conserving trials; trial t + 11520 is the non-conserving control paired with trial t.
  conserve      accuracy over answered conserving trials
  non_conserve  accuracy over answered non-conserving trials
  average       (conserve + non_conserve) / 2
  strict        share of answered pairs where both trials are correct
"""
import csv, gzip, os

D = os.path.dirname(os.path.abspath(__file__))
N = 11520

with gzip.open(f"{D}/scores.csv.gz", "rt") as f:
    r = csv.reader(f)
    names = next(r)[1:]
    cols = [[] for _ in names]
    for row in r:
        for j, v in enumerate(row[1:]):
            cols[j].append(None if v == "" else int(v))

rows = []
for name, v in zip(names, cols):
    main = [v[i] for i in range(N) if v[i] is not None]
    ctl = [v[i + N] for i in range(N) if v[i + N] is not None]
    pairs = [v[i] * v[i + N] for i in range(N) if v[i] is not None and v[i + N] is not None]
    c, nc = sum(main) / len(main), sum(ctl) / len(ctl)
    rows.append([name, 100 * c, 100 * nc, 100 * (c + nc) / 2, 100 * sum(pairs) / len(pairs)])

rows.sort(key=lambda r: -r[3])
with open(f"{D}/leaderboard.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["rank", "model", "conserve", "non_conserve", "average", "strict"])
    for i, r in enumerate(rows, 1):
        w.writerow([i, r[0]] + [f"{x:.2f}" for x in r[1:]])
print(f"wrote leaderboard.csv: {len(rows)} models")
