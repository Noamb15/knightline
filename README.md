# Knightline

A chess game reviewer that runs in your browser. Paste a PGN or open a `.pgn` file, and Stockfish grades every move.

**Use it: https://noamb15.github.io/knightline/**

## What you get
- An accuracy score for each player
- A label for every move, from Brilliant to Blunder
- An eval bar, a best-move arrow and a list of key moments
- A bookmark button that turns a chess.com game page into a PGN

The analysis runs on your device. Your games are not uploaded anywhere.

## How moves are graded
The grading is tuned to behave like chess.com's Game Review. It was fitted to 33 reviewed games (1,962 moves).

On games held out of the fitting, at depth 14, it gives the same label as chess.com 54% of the time (opening book moves excluded). Accuracy scores are off by about 6 points on average.

Known gaps:
- Brilliant is unreliable, because there were only 3 examples to learn from.
- There is no Book label for opening moves.
- The browser engine is Stockfish 10, which is much weaker than current versions.

Knightline is not affiliated with chess.com.

## Run it locally
```
python -m http.server 8000 --directory knightline
```
Then open http://localhost:8000.

## Command line version
`scripts/review.py` does the same review with a Stockfish installed on your computer. Put Stockfish on your PATH, or set `STOCKFISH` to its full path.
```
pip install -r requirements.txt
python scripts/review.py "e4 e5 Nf3 Nc6" white 18
```

## Tests
```
python -m unittest discover tests
node --test tests/page.test.mjs
```

## Layout
| Path | What it is |
|---|---|
| `knightline/index.html` | The whole web app in one file |
| `scripts/review.py` | Command line review |
| `scripts/compare.py` | Scores the rules against chess.com labels (needs a local data file that is not in this repo) |
| `games/` | Sample PGNs |

Every push to `main` runs the tests and then updates the site.
