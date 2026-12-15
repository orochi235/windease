## A hide-on-bury placement callback can leave the transaction partly applied
- where: src/layout/seam-bury.ts:225 (commitBury)
- scenario: A strip mixes uncontrolled panes with a panel using `onPlacementChange`. When the gesture restores the controlled panel's size, its callback synchronously sets the victim's hide lock through the store. Earlier pane sizes have already been restored, and `hideNode` then throws `LockedError` instead of completing the bury. The initial lock check runs before the callback, and the transaction retains the completed writes.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: synchronous placement callbacks inside a prevalidated mutation sequence
- confidence: sure

## Headless sticky clipping hides seams in uncovered gaps
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: A tracked grid has three rows with first-column cells in rows one and three marked sticky on x, and an ordinary cell in row two. Scroll until the frozen cells overlap the nonsticky seam after the second column. Their bounding rectangle covers row two, so the README's `frozenBands` and `clipUnderBand` path clips the seam there even though no sticky pane covers it. The React path clips against the individual boxes and keeps the exposed stretch.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: a bounding rectangle fills gaps between sticky placements
- confidence: sure

## Split previews discard a strategy's null initial state
- where: src/layout/split-preview.ts:42 (splitPreviewPlacements)
- scenario: Register a custom strategy for the split group with `initialState: () => null` and a layout that distinguishes its null initial state from undefined. The ordinary container layout passes null through, while the preview substitutes undefined. A valid stateful strategy can therefore throw or produce different pane geometry only during preview.
- evidence: read
- severity: low
- size: line
- cause: nullish fallback changes a valid strategy state
- confidence: sure

## Reversing across the entire seam range can leave the old pane armed
- where: src/layout/seam-bury.ts:74 (trackBury)
- scenario: A headless seam using the documented reducer is armed at its maximum with 50px overshoot and has 20px of travel back to its minimum. An ordinary reverse pointer event of 30px crosses the whole range and pushes 10px against the minimum. The reducer subtracts only that 10px from the old overshoot and still arms the maximum-side victim at 40px. At the minimum the old victim should be disarmed, and 10px against the new bound is below the 24px threshold.
- evidence: read
- severity: medium
- size: function
- cause: overshoot from different bounds shares one accumulator
- confidence: sure

## Skyline documents a rotation tie-break that its layout does not use
- where: src/layout/skyline.ts:83 (skylineStrategy)
- scenario: Place a single 40×80 tile in a 100×100 container with `rotate: true`. Both orientations have top edge y=0, so the documented top-edge comparison and upright tie-break predict 0 degrees. The strategy instead returns 90 degrees because it compares the far edge at y=40 against y=80. The existing rotation test also describes the far-edge rule in its concrete dimensions.
- evidence: read
- severity: low
- size: line
- cause: public rotation documentation names the wrong edge
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 6 -->
