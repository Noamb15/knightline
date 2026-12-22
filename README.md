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

## chess.com's own review
The **Import review** bookmark brings in a Game Review that you have open on chess.com. Knightline then shows chess.com's own labels, scores, accuracy and game rating instead of its own. Imported reviews are saved in your browser, so the game opens the same way next time.

Checked against 243 real reviews (17,500 moves): every label, score, accuracy and game rating came through unchanged. The review travels in the part of the address after the `#`, which is never sent to a server. Like the bot game bookmark, it depends on how chess.com's site works today, so a change there could break it. Opening the review of a game that chess.com has not reviewed yet can use one of your daily reviews.

## How moves are graded
The grading is tuned to give the same answers as chess.com's Game Review. It was worked out from 240 of its reviews (17,320 moves, players rated 100 to 3,465). All numbers below are at the default depth of 14.

| | Same as chess.com |
|---|---|
| Label of a move | 67.8% exactly the same, 92.9% the same or one step away |
| Accuracy | 2.1 points off on average |
| Game rating | 139 points off on average, within 200 points 80% of the time |

The label number comes from the same games the limits were tuned on. When half of the games were kept out of the tuning, the result on that half was about 67%. The accuracy and rating numbers are from games kept out of the fitting.

For exactly the same result, import chess.com's own review (see above). Without that it cannot reach 100%: chess.com scores moves with its own private engine, Torch, and Knightline uses Stockfish. The two often disagree about which of two good moves is best, and most of the differences are Best against Excellent.

### The rules
- **Win chance:** a move is graded by the win chance it loses. The same lead is worth more to stronger players, so the curve depends on the average rating of both. Without a rating in the PGN, Knightline uses 1000.
- **Excellent, Good, Inaccuracy, Mistake:** up to 2, 5.5, 12 and more than 12 points lost. chess.com publishes 2, 5, 10 and 20 for its own engine ([source](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc)).
- **Blunder:** more than 23 points lost, and material is lost as well.
- **Miss:** the opponent just made a mistake and you let it go, without losing material yourself.
- **Mistake in a lost game:** the win chance hardly moves there, so losing more material counts instead.
- **Great:** the only good move. In beginners' games (average rating below 800) it is given more easily, for example for the best reply to a huge error.
- **Brilliant:** the piece you moved can be taken for a real gain, the position still holds, and the game was not already won.
- **Book:** 3,177 named openings from lichess, plus positions seen at least 5 times in 10,075 public chess.com games. A big mistake is never called Book.
- **Accuracy and Game Rating** have no public formula ([accuracy](https://support.chess.com/en/articles/8708970-how-is-accuracy-in-analysis-determined), [rating](https://support.chess.com/en/articles/10773754-how-is-game-rating-calculated-in-game-review)), so both are fitted. The rating needs a rating in the PGN.

Known gaps:
- Brilliant finds 29 of chess.com's 62 and marks 18 that chess.com did not.
- There is no rule for chess.com's rare "Tricky" label (3 moves in all the reviews).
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
