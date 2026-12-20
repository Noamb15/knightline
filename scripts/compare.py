"""Score the grading rules against chess.com's own labels. No engine or packages needed.

Usage:  python scripts/compare.py
"""
import json, os, sys
from collections import Counter
from review import ORDER, accuracy, flip, grade

path = os.path.join(os.path.dirname(__file__), "..", "data", "chesscom_reviews.json")
if not os.path.exists(path):
    sys.exit("data/chesscom_reviews.json is missing. It is kept out of the GitHub repo.")
games = json.load(open(path, encoding="utf8"))
pairs, errs = Counter(), []
for g in games:
    prev, drops, before = 0.0, ([], []), ("cp", 20)
    for i, m in enumerate(g["moves"]):
        s = 1 if i % 2 == 0 else -1
        kind, v = m["eval"]                       # White's side, after the move
        opp = ("mate", 0) if m["san"].endswith("#") else (kind, -v * s)
        is_top = m["label"] in ("Best", "Great", "Brilliant")   # chess.com's engine, not ours
        label, drop = grade(before, flip(opp), is_top, opp == ("mate", 0), m["legal"], prev,
                            tuple(m["hang"]), m["captured"])
        pairs[m["label"], label] += 1
        drops[i % 2].append(drop)
        prev, before = drop, (kind, v * -s)
    errs += [abs(accuracy(d) - a) for d, a in zip(drops, g["accuracy"])]
given = ("Best", "Great", "Brilliant", "Forced", "Book")
rest = {k: n for k, n in pairs.items() if k[0] not in given}
print(f"{len(games)} games, {sum(pairs.values())} moves")
print(f"Same label (Excellent to Blunder): {sum(n for (a, b), n in rest.items() if a == b) / sum(rest.values()):.1%}")
print(f"Average accuracy error: {sum(errs) / len(errs):.1f} points")
print("\nchess.com \\ ours " + " ".join(f"{k[:6]:>6}" for k in ORDER))
for a in ORDER:
    print(f"{a:>16} " + " ".join(f"{pairs[a, b]:>6}" for b in ORDER))
