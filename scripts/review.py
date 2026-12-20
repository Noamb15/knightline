"""Grade a chess game with native Stockfish, using rules fitted to chess.com's Game Review.

Usage:  python scripts/review.py "<moves in SAN, space separated>" <white|black> [depth]
Needs:  pip install chess, and Stockfish on PATH (or its full path in the STOCKFISH variable)
"""
import math, os, shutil, sys
from collections import Counter

# Fitted to 33 chess.com Game Reviews (1,962 moves) on chess.com's own evals, which a
# modern Stockfish should be close to. Knightline has its own set: Stockfish 10 scores differently.
T = dict(k=.0034, cap=600, excellent=2.5, good=6, inaccuracy=11, mistake=22, great=16,
         gift=12, slack=0, keep=45, lost=20, lost_cp=100, acc=.082)
ORDER = ["Brilliant", "Great", "Best", "Forced", "Excellent", "Good", "Inaccuracy", "Miss", "Mistake", "Blunder"]
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}

# A score is ("cp", centipawns) or ("mate", n), from the mover's side. mate n > 0 means the mover mates in n.

def win(score, t=T):
    """Win chance in %. Any mate beats any centipawn score; a faster mate beats a slower one."""
    curve = lambda cp: 50 + 50 * (2 / (1 + math.exp(-t["k"] * max(-t["cap"], min(t["cap"], cp)))) - 1)
    kind, v = score
    if kind == "cp":
        return curve(v)
    top = curve(t["cap"])
    x = top + (100 - top) / math.sqrt(max(1, abs(v)))
    return x if v > 0 else 100 - x

def flip(score):
    """Opponent's score after a move -> mover's score before it, so an on-time mate costs nothing."""
    kind, v = score
    if kind == "cp":
        return "cp", -v
    return "mate", 1 - v if v <= 0 else -v

def grade(before, after, is_top, is_mate, legal, prev_drop, hang=(0, False), captured=0, t=T):
    """Return (label, drop). hang = (material left en prise, is it a piece), captured = value taken."""
    wb = win(before, t)
    wa = wb if is_top else win(after, t)
    drop = max(0.0, wb - wa)
    mate_in = before[1] if before[0] == "mate" and before[1] > 0 else 0
    mate_now = after[1] if after[0] == "mate" and after[1] > 0 else 0
    if legal == 1:
        c = "Forced"
    elif is_top or is_mate:
        c = "Great" if prev_drop >= t["great"] else "Best"
    elif mate_in and mate_now:
        late = mate_now - mate_in
        if late <= 1: c = "Excellent"
        elif late == 2: c = {1: "Miss", 2: "Good"}.get(mate_in, "Excellent")
        else: c = "Miss" if mate_in <= 2 else "Good"
    elif 0 < mate_in <= 3:
        c = "Miss"
    else:
        c = ("Excellent" if drop <= t["excellent"] else "Good" if drop <= t["good"] else
             "Inaccuracy" if drop <= t["inaccuracy"] else "Mistake" if drop <= t["mistake"] else "Blunder")
        # Already losing: win chance barely moves, so look at what else was thrown away.
        if drop <= t["inaccuracy"] and wb < t["lost"] and before[0] == "cp":
            if (before[1] - after[1] >= t["lost_cp"]) if after[0] == "cp" else (-3 <= after[1] < 0):
                c = "Mistake"
        # Miss: you hand back what the opponent just gave you, or drop a win but are still fine.
        if drop > t["inaccuracy"] and prev_drop >= t["gift"] and wa >= wb - prev_drop - t["slack"]:
            c = "Miss"
        elif c in ("Mistake", "Blunder") and wa >= t["keep"]:
            c = "Miss"
    if c in ("Best", "Great", "Excellent") and drop <= t["excellent"] and wa >= 50:
        if hang[0] >= 5 and hang[1] and hang[0] - captured >= 2:
            c = "Brilliant"
    return c, drop

def accuracy(drops, t=T):
    return 100 * math.exp(-t["acc"] * sum(drops) / len(drops)) if drops else 0.0

def captured_value(b, m):
    return 1 if b.is_en_passant(m) else VAL[b.piece_type_at(m.to_square)] if b.is_capture(m) else 0

def see(b, sq):
    """Material the side to move wins by capturing on sq."""
    best = 0
    for m in list(b.legal_moves):
        if m.to_square == sq and b.is_capture(m):
            v = captured_value(b, m) + (VAL[m.promotion] - 1 if m.promotion else 0)
            b.push(m); v -= see(b, sq); b.pop()
            best = max(best, v)
    return best

def hanging(b):
    best = (0, False)
    for sq in {m.to_square for m in b.legal_moves if b.is_capture(m)}:
        v = see(b, sq)
        if v > best[0]:
            best = (v, b.piece_type_at(sq) not in (None, 1))
    return best

def review(moves, depth=18):
    import chess, chess.engine
    path = os.environ.get("STOCKFISH") or shutil.which("stockfish") or "/usr/games/stockfish"
    if not os.path.exists(path):
        sys.exit("Stockfish not found. Install it, or put its full path in the STOCKFISH variable.")
    def score(info, side):
        s = info["score"].pov(side)
        return ("mate", s.mate()) if s.is_mate() else ("cp", s.score())
    rows, prev, b = [], 0.0, chess.Board()
    with chess.engine.SimpleEngine.popen_uci(path) as eng:
        limit = chess.engine.Limit(depth=depth)
        info = eng.analyse(b, limit)
        for i, san in enumerate(moves):
            side, before, pv, legal = b.turn, score(info, b.turn), info["pv"], b.legal_moves.count()
            line = b.variation_san(pv[:6])
            mv = b.parse_san(san)
            taken = captured_value(b, mv)
            b.push(mv)
            mate = b.is_checkmate()
            if mate: opp = ("mate", 0)
            elif b.is_game_over(): opp = ("cp", 0)
            else:
                info = eng.analyse(b, limit)
                opp = score(info, b.turn)
            after = flip(opp)
            cls, drop = grade(before, after, mv == pv[0], mate, legal, prev, hanging(b), taken)
            rows.append(dict(n=i // 2 + 1, side="W" if side else "B", san=san, cls=cls, drop=drop,
                             before=before, after=after, line=line))
            prev = drop
            if b.is_game_over(): break
    return rows

def show(score):
    return f"M{score[1]}" if score[0] == "mate" else f"{score[1] / 100:+.2f}"

def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    me = "W" if sys.argv[2].lower().startswith("w") else "B"
    rows = review(sys.argv[1].split(), int(sys.argv[3]) if len(sys.argv) > 3 else 18)
    for col in "WB":
        r = [x for x in rows if x["side"] == col]
        c = Counter(x["cls"] for x in r)
        print(f"{col}{' (you)' if col == me else ''} accuracy {accuracy([x['drop'] for x in r]):.1f} | "
              + ", ".join(f"{k} {c[k]}" for k in ORDER if c[k]))
    for x in rows:
        print(f"{x['n']}{x['side']} {x['san']:7} {x['cls']:10} acc={accuracy([x['drop']]):.0f} "
              f"eval_before={show(x['before'])} after={show(x['after'])} drop={x['drop']:.1f}% best_line: {x['line']}")

if __name__ == "__main__":
    main()
