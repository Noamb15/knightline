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

The [Knightline extension](extension/README.md) does the same without a bookmark, as soon as you pick a game that chess.com has reviewed.

Checked against 243 real reviews (17,500 moves): every label, score, accuracy and game rating came through unchanged. On 17 more games, all 1,380 labels were also the same as the ones chess.com shows on its own screen. The review travels in the part of the address after the `#`, which is never sent to a server. Like the bot game bookmark, it depends on how chess.com's site works today, so a change there could break it. Opening the review of a game that chess.com has not reviewed yet can use one of your daily reviews.

## How moves are graded
When there is no chess.com review to import, Knightline grades the moves itself with Stockfish. It is tuned to give the same answers as chess.com's Game Review, using 715 of its reviews (55,207 moves).

| Same label as chess.com | Balanced (depth 14) | Deep (16, default) | Deepest (18) |
|---|---|---|---|
| 76 games never used for training (5,870 moves) | 73.4% | 75.0% | 75.7% |
| Games left out of the training (5 rounds, 715 games) | 73.8% | 75.0% | 75.3% |

On those 76 games, 95.6% of the labels are the same or one step away at the default depth, and accuracy is 1.9 points off on average. The game rating is 139 points off on average, measured earlier on games kept out of the fitting.

**It cannot reach 100% on its own.** chess.com scores moves with its private engine, Torch, and Knightline uses Stockfish. Even a model that was given Torch's own scores and best moves got 90.9% of the labels right, and only 1 of 242 games completely right. For exactly the same result, import chess.com's own review (see above).

chess.com's reviews also depend on the engine picked in its settings. Its own Stockfish review and its own Torch review gave the same label on only 69.5% of 1,380 moves. Even Torch does not match itself: at the Standard strength it gave the same label as at the default strength on 77.9% of 682 moves. Knightline matches 76.2% of those same moves at depth 18 and 74.9% at depth 16.

On 240 of the same reviews and the same Stockfish scores, [WintrChess](https://github.com/WintrCat/wintrchess)'s rules (without its Brilliant check) match 54.1% of the labels, and chess.com's published limits with the Lichess win-chance curve match 57.4%.

### How it decides
The rules below give a first label. Then a trained model (`knightline/labels.json`: 3,600 small decision trees and two small neural networks) looks at that label and 82 other numbers, such as how the engine's opinion changed as it searched deeper, and picks the final one. The networks also see the moves before and after. If the model cannot load, the rules decide.

### The rules
- **Win chance:** a move is graded by the win chance it loses. The same lead is worth more to stronger players, so the curve depends on the average rating of both. Without a rating in the PGN, Knightline uses 1000.
- **Excellent, Good, Inaccuracy, Mistake:** up to 2, 5.5, 12 and more than 12 points lost. chess.com publishes 2, 5, 10 and 20 for its own engine ([source](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc)).
- **Blunder:** more than 23 points lost, and material is lost as well.
- **Miss:** the opponent just made a mistake and you let it go, without losing material yourself.
- **Mistake in a lost game:** the win chance hardly moves there, so losing more material counts instead.
- **Great:** the only good move. In beginners' games (average rating below 800) it is given more easily, for example for the best reply to a huge error.
- **Brilliant:** the piece you moved can be taken for a real gain, the position still holds, and the game was not already won.
- **Book:** chess.com's own opening book, worked out from the opening links of 202,719 public games. If a game comes from chess.com, its link often names the last book move, and that move is used directly. This finds 774 of 778 Book moves in the 76 games and marks 25 extra. Opening names come from the lichess list.
- **Accuracy and Game Rating** have no public formula ([accuracy](https://support.chess.com/en/articles/8708970-how-is-accuracy-in-analysis-determined), [rating](https://support.chess.com/en/articles/10773754-how-is-game-rating-calculated-in-game-review)), so both are fitted. The rating needs a rating in the PGN.

Known gaps:
- Brilliant finds 10 of chess.com's 20 in the 76 games and marks 9 that chess.com did not.
- A review takes about 19 seconds a game at the default depth on the test computer, and 9 seconds with Balanced. Phones use Fast (depth 12).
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
| `knightline/openings.json` | The opening book, built by `scripts/chesscom_book.mjs` and `scripts/build_openings.mjs` |
| `knightline/labels.json` | The trained model |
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
