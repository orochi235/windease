# A strip seam's limits are where its own drag takes it

**Status: built, 2026-12-22.** Mike approved building without a plan review. It ends the `TODO.md` entry "Strip resize
limits have formulas of their own" (scour cause `resize-arithmetic-apart-from-layout`, 136 defects).

## The problem

A strip seam reports `bounds` (`valueMin`, `valueMax`, `atMin`, `atMax`), which a host turns into `aria-value*`, into
the delta Home and End send, and into when an overshoot arms a bury. The drag that moves the seam is a second piece of
code. Before this change the two were worked out apart, per resize mode:

| Seam | Its limits came from | Its drag came from |
| --- | --- | --- |
| redistribute, `justify: start` | `resizeCeiling`: the row less the panes before, less the floors after | `redistributeResize`, `shareOut`, `pinRest`, then share storage |
| neighbor | `neighborRange`: the two panes' floors and caps | `neighborResize`, then admission under `unplaced` |
| `justify: end`, trailing | `trailingBounds`, then `fullEndFloor` patched over a full row | `trailingResize` or `endLeftResize` |
| `center` / `between` | `boundsFor`, then `reachableSeamBounds` re-measuring travel | `seamGrowth`, `extentForTravel` |
| `overlap` | `seamPositionBounds` over `overlapSeamAt`, then a bury re-check | `overlapResizeTarget` |
| `step` | `stepBounds` rounding the range | `resizeTarget`, then the layout's own `stepped` rounding |

Each formula approximates what the drag does and what the layout then renders. The layout has more in it than any of
them: shares that renormalize, a stepped row that hands its leftover fraction to some pane, an `unplaced` row that admits
or withholds panes, locks, caps that pass space on. So they disagree, and every disagreement is a defect of one of these
shapes:

- **The range promises travel the drag refuses.** A seam beside a resize-locked pane, a full `end` row, a centered row
  with a capped fill pane: `aria-valuemax` says it can move, the drag leaves it put (d-9299380042, d-934a6577b0,
  d-a6f1ed12cb, d-92abf2a4f3, d-ec2f57d17c, d-e7ac89ed16, d-0563d02180, d-6dd56de476).
- **The drag goes past what the range says.** A scroll pane past its advertised maximum, a stepped End overshooting
  (d-5ab8ae4e18, d-f235862e65, d-90fddf4859).
- **The drag resizes panes and leaves the seam where it was, or moves it against the pointer.** (d-470533f777,
  d-9620d502d4, d-a49f903a0f, d-c08db84e10, d-5db3adf8e6, d-4004848e12, d-f649119223.)
- **The drag resizes a pane it must not**: a locked one, or one a step's rounding lands on (d-75289cadba, d-47fc470d6f,
  d-268cdd5d52).
- **Bury arms at the wrong place**, because "reached its floor" was a formula too (d-26c7a85114, d-ca92c394e8).

Every one of the 136 is marked fixed, each by its own patch to its own formula. A new mode, or a new state a row can be
in, meets the formulas again.

## The change

### 1. A seam's limits are measured

`seamBounds` (`src/layout/strip/reach.ts`) finds each end of a seam's range by sending its own drag all the way, 10⁷ px
each way, laying the row out again with the writes that drag proposes, and reading where the seam landed. That landing,
less where the seam is now, is the travel to each end. `valueNow` keeps the units each seam already reported (a pane's
extent, or the seam's offset along the row where its travel is not that pane's); the range is the seam's travel from it,
which is what Home and End send.

Nothing about resize modes is in it. Whatever the drag does under `neighbor`, `justify`, `overflowMode`, `step`, a lock,
a cap, or an admission check, the limits are where that leads. Travel past 5 × 10⁶ px is a seam with no end (a scrolling
pane with no cap) and reports `Infinity`, as before.

A bury needs to know which pane a seam stops on. Under `neighbor` with an `overshoot`, the down probe's landed row says
whether the pane before the seam is at its floor (within one `step`), and the up probe whether the pane after it is. A
seam beside a resize-locked pane buries nothing, as before.

"Laid out" means `seamOf`, which takes the steps `layout` takes (`placedOf`, `mainSizes`, `paneStart`), so the probe
and the drawn row cannot drift apart.

### 2. The drag is judged by the layout

`dispatchStrip` (the strategy's `dispatchAffordance`) now wraps the per-mode code, renamed `proposeStrip`. It lays out
what `proposeStrip` proposes and keeps it only if the seam moved the way it was asked:

- the same drag sent all the way sets the end. A drag that asks to go at least that far gets exactly those writes, and so
  does one whose writes would carry the seam past it. This is what makes End land on `valueMax`;
- writes that leave the seam where it is, or move it against the pointer, are dropped;
- the direction is the travel the event asks for, from the pointer when it carries one (`askedTravel`).

The per-mode code keeps its own clamps (`resizeCeiling`, `neighborRange`, `fullEndFloor` in `bounds.ts`) as the first
guess at a target. They are no longer a statement about limits: nothing reads them but the drag, and the layout overrules
them.

### 3. The layout's rounding leaves a locked pane alone

`stepped` handed a row's leftover fraction to whichever pane could take it, a resize-locked one included, so a stepped
drag beside a locked pane resized it. A locked pane is now out of that list. This is a layout fix the drag checks of §2
exposed, not part of the measuring.

### 4. Cost

A probe is a full drag plus a row layout, twice per seam. Measured on the shapes below (`scripts/bench-strip-limits.ts`),
that is 10 to 60 times the closed-form bounds. Two things bring it back down:

- **Bounds are measured when read.** `withLazyBounds` puts a getter on the seam that measures once and replaces itself
  with the value. A layout run for a drop preview, for focus, or for a drag's own dispatch reads no seam's limits, and pays
  nothing. A host drawing seams reads them once per layout. A seam that can bury measures eagerly, since `bury` depends on
  where it stops.
- **`toStored` remembers its last answer.** `pinRest` ends by storing the same writes `placementWrites` stores next. A
  one-entry memo keyed on the inputs' identity and the writes halves a probe's row resolutions.

The grid's reach (`docs/TODO.md`, Performance) costs 170 ms because it repacks once per candidate span. A strip probe
does not search: one drag each way, whatever the row.

### 5. A lint rule keeps it so

`scripts/one-seam-reach.grit` refuses, under `src/layout/strip/` outside `reach.ts`, an object literal with a `valueMin`
or `valueMax` key, and any call to `proposeStrip`. A new formula for a limit, or a drag that skips the layout's judgment,
fails lint.

## States

| State | What happens |
| --- | --- |
| mid-drag, transaction | The host lays out and dispatches against the same items; bounds are measured from the items that layout was given. |
| nested, wrapped | Warp's bury travel projection already sent `dispatchStrip` and laid out; it now gets the judged drag. Mirror flips the measured range. |
| zoomed | A zoomed strip draws no seams, and its drag refuses, as before. |
| scrolled | A scroll pane with no cap reports an unbounded maximum. |
| turned | The probe measures slots, which is what the drag writes. |
| hidden, collapsed, unplaced | Measured through `placedOf`; a drag whose own writes would withhold its pane reports no travel and is traced. |
| pinned | `placedOf` admits pinned panes first in the probe as in the layout. |
| locked | A seam whose drag cannot move it reports no travel; rounding no longer moves a locked pane. |
| keyboard | Home and End send the measured travel and land on it; arrows still move one `step`, or the host's key step. |

## How it is checked

`src/layout/strip.seam-reach.test.ts` generates 300 seeded rows over every resize mode, `justify`, overflow mode, step,
gap, floor, cap, pin, share, pixel size, and lock, and asks of every seam:

1. Home and End move the seam exactly to `valueMin` and `valueMax`;
2. no drag of -500 to 500 px carries it outside them;
3. at an end, a drag that way does not move it;
4. a drag moves the seam the way it was asked or changes nothing drawn, keeps the same panes placed, and resizes no
   locked pane.

Against the old bounds, 1 and 2 failed for about 100 seams; with probed bounds and the old drag, 1, 2, and 4 still
failed. `e2e/strip-seam-reach.spec.ts` drives the `Strip / Seam Reach` story in a browser over eight configurations: Home
and End on every seam, a drag far past a limit, and a locked pane.

## As built

Where the code differs from the design above:

- **An end is where the drag stops when sent there again.** A probe's writes can store a pane differently from how it
  started (a step's fraction moved, a share turned to pixels), and from there the same drag could reach a little further,
  so End was not idempotent. `farthest` sends the drag again from where it landed, up to four rounds, until the seam stops
  moving, and both the bounds and the dispatch's end use the merged writes. A seam that moved less than 10⁻⁴ px did not
  move.
- **The host already hides a seam that would resize a locked pane** (`affects` holding a resize-locked node), so the
  locked-pane disagreements the property test found at the strategy were not visible in an app. What was visible is the
  stepped rounding of §3, which resized a locked pane the seam did not name. The story's `locked scroll` row shows it.
- **Bury's "at its floor" allows one step**: a stepped neighbor seam stops on the first whole step above a floor, and arms
  there, as `strip.resize-regressions.test.ts` already required.
- The guard's end comparison uses the asked travel, so a pointer that ran ahead of the seam and comes back still counts
  from the pointer, as the per-mode code did.

What it cost, as the median of 400 `layout()` calls per row in `scripts/bench-strip-limits.ts` (tsx on this laptop, 1200 px
row, 2026-12-22). Before, bounds were always computed; after, a layout that reads no `bounds` and one that reads every seam's:

| Row | Before | After, unread | After, every seam read |
| --- | ---: | ---: | ---: |
| 4 shares | 13 µs | 9 µs | 256 µs |
| 8 shares | 10 µs | 12 µs | 675 µs |
| 6 pixel sizes | 7 µs | 10 µs | 190 µs |
| 6, `neighbor` | 11 µs | 11 µs | 246 µs |
| 6, `step: 8` | 24 µs | 13 µs | 500 µs |
| 5, `center` | 82 µs | 8 µs | 133 µs |
| 5, `end` | 18 µs | 9 µs | 94 µs |
| 12, `unplaced` | 2,530 µs | 23 µs | 3,083 µs |
| 12, `unplaced`, `step: 10` | 321 µs | 28 µs | 774 µs |
| 8, `overlap` | 28 µs | 12 µs | 651 µs |
| 10, `scroll` | 9 µs | 16 µs | 313 µs |
| 20 shares | 19 µs | 24 µs | 873 µs |

A host drawing a typical three-to-five pane strip pays a quarter of a millisecond a layout for its seams' limits, and
under a millisecond up to 20 panes; a crowded `unplaced` row pays about what it paid before. Everything else that lays a
strip out pays nothing for them. A drag pays one extra probe each way per pointer move for the guard.

No existing unit test or browser spec changed its expectation. 147 of 149 strip, seam, split, and workspace browser specs
and the whole unit suite passed with the first version; the two that failed were new ones in this change.

What is left: the per-mode code in `src/layout/strip/drag/` still computes a first guess with its own clamps. It can no
longer advertise anything, and the layout overrules it, but a wrong guess shows up as a drag that stops short of the
pointer inside the range. The property test samples that from both sides (test 2 and test 4) and found none.
