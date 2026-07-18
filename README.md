# Spark Stacker

A cozy drop-and-merge canvas game. Drop glowing sparks into a well; when two
matching bodies touch they fuse into the next thing in the night-sky
progression:

> spark → ember → star → planet → sun → galaxy → cosmos

It's a calm, wholesome take on the classic "drop two things, matching ones
merge into a bigger thing" mechanic. Everything runs in a single `<canvas>`
with no dependencies and no build step.

## How to run

It's a static page — just open it:

```bash
# from this directory
open index.html        # macOS
xdg-open index.html    # Linux
# or double-click index.html in your file manager
```

No server, install, or API key needed.

### Controls

- **Move the mouse / finger** to aim the falling spark.
- **Click, tap, or press Space** (or ↓) to drop.
- **← / →** nudge the aim left and right.
- Keep the stack **below the red danger line** — if a settled body pokes above
  it, the well overflows and the round ends. Your best score is saved locally.

## How it works

- `physics.js` — the pure simulation: gravity, wall/floor collisions, and the
  merge rules. It has no browser dependencies so it can be unit tested directly.
- `game.js` — rendering, input, and the game loop, built on top of `physics.js`.
- `index.html` — layout, styling, and the HUD.

## Tests

Run the automated test suite with Node's built-in test runner (Node 18+):

```bash
node --test
```

This checks the merge logic (equal tiers fuse and score, different tiers push
apart, the top tier can't merge further, gravity settles a body on the floor,
the merge callback fires) and smoke-tests that `index.html` wires up the canvas
and both scripts.

## What "working correctly" looks like

- `node --test` reports **8 passing tests, 0 failing**.
- Opening `index.html` shows a starry well with a score HUD.
- Dropping two sparks of the same type onto each other **fuses them into a
  single larger body** and the **score goes up** — the concrete, checkable
  success metric.
- Overfilling past the red line ends the round and shows a "Play again" button.
