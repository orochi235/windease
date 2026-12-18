## A destroy bury throws when the victim becomes locked before release
- where: src/layout/seam-bury.ts:200 (commitBury)
- scenario: A headless host arms a destroy bury while the pane and its children are unlocked, then a child gains a destroy lock before release. Calling the exported commit helper throws LockedError through unregisterNode. The helper documents returning false when the action is refused, as it does for a newly applied hide lock on a hide bury.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: destroy branch delegates refusal to the throwing store operation
- confidence: sure

## Shelf can start a new row even when the only usable rotation fits the current row
- where: src/layout/shelf.ts:115 (shelfStrategy.layout)
- scenario: With rotate enabled, default scroll overflow, and a 100px wide shelf, pack a 30×30 tile followed by a 120×60 tile. The second tile has to turn and its 60px width fits the 70px remaining on the current row. The strategy places it at (0,30) instead of (30,0), adding 30px to the packed height. The row-selection rule should start a new row when the item cannot fit the open one in its usable orientation.
- evidence: read
- severity: low
- fix: src/layout/shelf.ts
- size: line
- cause: current-row rotation fallback is gated on bounded mode
- confidence: likely

## Shelf changes a withheld pane's wrapping width back to its fallback
- where: src/layout/shelf.ts:36 (keepWrappingWidths)
- scenario: A height-by-content pane supplies a preferred size as a fallback and has a current natural width that differs, as permitted by the headless host's natural measurement input. In a bounded shelf, reduce the bin height so that the pane is withheld. The shelf packed it at the natural width when there was room, but now reports the preferred width for the offscreen probe. The React probe gives this hint precedence over the previous placed width, rewrapping the same content and potentially changing whether it fits. With a valid natural size the probe should preserve the width the shelf used to make the fit decision.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts
- size: line
- cause: preferred width takes precedence only in the measurement path
- confidence: sure

## Clipping can keep an offscreen stretch and discard the only visible resize handle
- where: src/layout/sticky.ts:173 (clipUnderBands)
- scenario: In a horizontally and vertically scrolled grid, a row seam spans layout x=0–400, the visible x range is 200–300, and a single sticky heading cell at x=200–240 overlaps the seam on y. The helper keeps x=0–200 because it is longer than x=240–400. The viewport then clips away the entire retained stretch, leaving no pointer handle at x=240–300 even though that part of the seam is clear.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: longest stretch is selected before applying the viewport bounds
- confidence: sure

## Coordinated hide restoration can deliver a stale placement bag to a later owner
- where: src/layout/seam-bury.ts:246 (commitBury)
- scenario: Two resized panes have placement owners that apply the proposed whole bags. When restoring a hide bury, the first owner's callback also updates an unrelated placement key on the second pane. The second callback receives a bag computed before the first callback ran, so applying that bag reverts the unrelated update. The restoration should overlay the captured size and share on the second pane's current placement at delivery time.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: deferred owner delivery captures the entire placement before callbacks run
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 5 -->
