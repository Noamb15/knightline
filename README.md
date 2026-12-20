# Knightline

A chess game reviewer that runs in your browser. Type your chess.com username, pick a game, and Stockfish grades every move.

**Use it: https://noamb15.github.io/knightline/**

## What you get
- **Your games:** type your chess.com username and pick a game. Bot games come in through a one-click bookmark.
- **Guided review:** press play and the game runs, then stops at key moves such as blunders, misses and best moves. It explains what happened and can show the best move on the board. You choose where it stops.
- **Report:** accuracy for both players, a label for every move from Brilliant to Blunder, the name of the opening, and an evaluation graph.
- **Sounds:** for moves, captures, checks and checkmate, with a mute button.
- **Single games:** paste a PGN, or open or drop a `.pgn` file.

The analysis runs on your device. The site asks chess.com for the games of the username you type and sends nothing else.

## Bot games
chess.com's public game list leaves out games against bots. The **Sync bot games** bookmark reads them from chess.com while you are logged in, then opens Knightline with them. They are saved only in your browser. It uses the same request as chess.com's own Game History page, which is not a documented API, so a change there could break it.

## How moves are graded
The grading is tuned to behave like chess.com's Game Review. All numbers below are at the default depth of 14.

- **Labels** are fitted to 33 reviewed games (1,962 moves). Knightline gives the same label as chess.com about 64% of the time (opening book moves excluded). On 54 more reviews of stronger players, about 81% of moves land in the same category totals.
- **Accuracy** is fitted to 189 reviewed games of players rated 125 to 3,460. On games held out of the fitting it is 2.6 points from chess.com on average.
- **Game rating** is an estimate from that one game, using accuracy, both players' ratings and the result. It is fitted to 174 Game Ratings from chess.com. On held-out games it is 153 points off on average, and within 200 points 77% of the time. It needs a rating in the PGN.

Opening moves get the Book label from a list of 3,865 named opening lines. It finds 110 of the 121 moves chess.com marked as Book in those 33 games, and marks 12 that chess.com did not. A move that loses a lot is never called Book.

### What chess.com has published
- It grades a move by the win chance it loses: Excellent up to 2 points, Good up to 5, Inaccuracy up to 10, Mistake up to 20, Blunder above that ([source](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc)). The win chance depends on the player's rating, and that formula is not public.
- Accuracy ([source](https://support.chess.com/en/articles/8708970-how-is-accuracy-in-analysis-determined)) and Game Rating ([source](https://support.chess.com/en/articles/10773754-how-is-game-rating-calculated-in-game-review)) have no public formula.

Knightline's own limits, fitted to chess.com's labels, came out close: 2.5, 6, 11 and 20. They match slightly more labels than the published ones on the same 33 games.

Known gaps:
- The opening book is smaller than chess.com's. In strong players' games it marks about a third fewer Book moves.
- Brilliant is cautious. Against 87 chess.com reviews it finds 9 of 25 and marks 3 that chess.com did not.
- The first review downloads the 94 MB engine. After that it comes from the browser's cache.

Knightline is not affiliated with chess.com.

## Run it locally
```
node scripts/get_engine.mjs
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
| `knightline/index.html` | The web app |
| `knightline/openings.json` | The opening book, built by `scripts/build_openings.mjs` |
| `scripts/get_engine.mjs` | Downloads the engine into `knightline/engine/` |
| `scripts/review.py` | Command line review |
| `scripts/compare.py` | Scores the rules against chess.com labels (needs a local data file that is not in this repo) |
| `games/` | Sample PGNs |

Every push to `main` runs the tests and then updates the site.

## Credits
- Chess engine: [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) (GPL-3.0), the full single-threaded build. The site serves it unchanged, with its licence in `engine/Copying.txt`. A smaller build takes over if the full one cannot start.
- Move rules: [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), loaded from cdnjs
- Openings: [lichess chess-openings](https://github.com/lichess-org/chess-openings) (CC0)
- Chess pieces: [Colin M.L. Burnett](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces), used under the BSD licence
