## Replacing a typed-array window can be omitted from history
- where: src/history.ts:42 (sameTransactionSnapshot)
- scenario: An editor snapshots a Uint8Array window into a zero-filled canvas buffer. A transaction moves that equally sized window to another offset in the buffer. The bytes in the two windows match, so history discards the transaction even though structuredClone preserves byteOffset and restoring the snapshot would select a different region for the next edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: view comparison only reads the exposed bytes
- confidence: sure

## A layout's explicit strip strategy can lose its nested resize locks
- where: src/layout-node-adapter.ts:306 (stripOver)
- scenario: Keep a grid ContainerHost attached to a root that contains a nested strip with a resize-locked child. Call runStrategyForContainer on the same root with stripStrategy to draw an alternate layout. The explicit strategy draws a strip, but stripOver asks the attached host's grid strategy whether the root arranges a row. It skips lock propagation, and the returned strip offers a movable seam beside the locked subtree.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/container-host/state.ts
- size: function
- cause: root lock projection resolves a different strategy from the one drawing the row
- confidence: sure

## A seam can reveal a locked pane in a perpendicular strip with an aspect ratio
- where: src/layout-node-adapter.ts:482 (hasLockedStripDescendant)
- scenario: In a 600×500 horizontal fill strip with crossAlign set to center, give the first of two equal panes aspect 1 and make it a vertical strip with overflowMode set to unplaced. Give its two children preferred heights of 160px each and lock the second child's resize. At the first pane's 300×300 viewport the second child is withheld. The outer seam can grow the first pane to 340px wide and therefore 340px tall, bringing the locked child into layout. The lock walk assumes only a same-axis or turned strip can gain room from this seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: perpendicular capacity check ignores aspect-driven cross extent
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 3 findings, files read: 8 -->
