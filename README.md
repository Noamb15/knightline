# Knightline

A chess game reviewer that runs in your browser. Type your chess.com username, pick a game, and Stockfish grades every move.

**Use it: https://noamb15.github.io/knightline/**

## What you get
- **Your games:** type your chess.com username and pick a game. Bot games come in through a one-click bookmark.
- **Guided review:** press play and the game runs, then stops at key moves such as blunders, misses and best moves. It explains what happened and can show the best move on the board. You choose where it stops.
- **Report:** accuracy for both players, a label for every move from Brilliant to Blunder, and an evaluation graph.
- **Single games:** paste a PGN, or open or drop a `.pgn` file.

The analysis runs on your device. The site asks chess.com for the games of the username you type and sends nothing else.

## Bot games
chess.com's public game list leaves out games against bots. The **Sync bot games** bookmark reads them from chess.com while you are logged in, then opens Knightline with them. They are saved only in your browser. It uses the same request as chess.com's own Game History page, which is not a documented API, so a change there could break it.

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

## Credits
- Chess engine: [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), loaded from cdnjs
- Move rules: [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), loaded from cdnjs
- Chess pieces: [Colin M.L. Burnett](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces), used under the BSD licence
