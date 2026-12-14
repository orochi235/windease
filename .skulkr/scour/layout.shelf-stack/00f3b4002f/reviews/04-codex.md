## A controlled placement callback can leave a hide-bury half committed
- where: src/layout/seam-bury.ts:209 (commitBury)
- scenario: Put an uncontrolled sidebar before a controlled pane in a strip with `overshoot: 'hide'`, resize both with the seam, and arm a bury on the sidebar. During restoration the uncontrolled sidebar is written first. If the controlled pane's placement callback throws, the transaction ends with the sidebar's size restored, the controlled pane still resized, and the sidebar still visible. A failed restoration must not leave only part of the row restored.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: fallible host callbacks interleaved with store mutations
- confidence: sure

## A split preview drops the deprecated placement alias that the committed strategy receives
- where: src/layout/split-preview.ts:37 (splitPreviewPlacements)
- scenario: Register a custom strategy under `strip` that still uses `item.meta?.weight` to divide a split, and give the two panels placement weights of 1 and 3. The preview drops `meta` from both items, so the custom strategy falls back to an even split. After the drop, the adapter supplies the weights through both `placement` and the supported deprecated `meta` alias, so the panes jump to a 1:3 split.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing compatibility alias after placement sanitization
- confidence: sure

## Headless sticky clipping removes handles across gaps between frozen cells
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: Freeze a row-number cell in the first and fifth rows of a grid on x only. After horizontal scrolling puts a vertical seam in their x range, suppose the two cells cover y=0–20 and y=80–100. The documented headless combination of `frozenBands` and `clipUnderBand` sees one rectangle covering y=0–100 and clips the whole seam away. The React renderer clips against the individual cells and leaves y=20–80 available to grab.
- evidence: read
- severity: medium
- fix: README.md
- size: design
- cause: bounding-box union fills gaps between frozen cells
- confidence: sure

## A seam can still destroy a pane after the user drags it back above its floor
- where: src/layout/seam-bury.ts:85 (trackBury)
- scenario: With a destroy threshold of 24 px, drag a strip seam to the right pane's 80 px floor, push another 80 px to arm it, then drag 25 px back into the seam's range. The strip resizes the pane to 105 px, but the tracker holds 55 px of overshoot and keeps the pane armed. Releasing destroys the pane even though the seam has moved away from the floor. Backing out of the clamp should disarm the bury.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: accumulated pointer travel outlives contact with the clamp
- confidence: sure

## Hiding a root can erase a size change on the other axis
- where: src/layout/seam-bury.ts:195 (commitBury)
- scenario: Begin a horizontal workspace hide gesture on a root with `hints.size: { w: 240, h: 160 }`. The seam writes a new width and records the root as written. While the gesture is active, the host updates that root's height to 200. Committing the bury restores the entire captured size, so revealing the root brings it back at height 160. The horizontal seam should restore its starting width and preserve the later height update.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: restoration tracks writes by node and replaces the entire size bag
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 6 -->
