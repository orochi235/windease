## A reverse drag that crosses the entire seam range can leave the old pane armed
- where: src/layout/seam-bury.ts:73 (trackBury)
- scenario: A headless host feeds the reducer its previous overshoot as described in the seam-bury guide. With a 20 px seam range, both candidates eligible, and a 24 px threshold, push 60 px against the max clamp, then reverse by 50 px in one pointer event. The seam crosses its range and pushes 30 px past min. The reducer adds -30 to the old +60 and still arms the max pane. The excess past min should arm the min pane.
- evidence: read
- severity: medium
- size: function
- cause: overshoot at opposite clamps shares one accumulator
- confidence: sure

## A controlled placement callback can interrupt a hide after some sizes have been restored
- where: src/layout/seam-bury.ts:222 (commitBury)
- scenario: Mix controlled and uncontrolled panes in a strip with hide overshoot. On release the controlled pane's onPlacementChange callback switches the UI into a mode that resize-locks a later pane whose size also needs restoring. The lock preflight already ran. The later patch throws, earlier restorations remain, and the victim stays visible. Restoration and hide should finish before placement owners are notified.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: placement-owner callbacks run between preflight and mutation
- confidence: sure

## A split preview drops a strategy's null initial state
- where: src/layout/split-preview.ts:42 (splitPreviewPlacements)
- scenario: Register a custom split strategy under the strip key via the documented strategy registry. Its initialState returns null to represent an untouched split, and layout uses null for the default distribution. A real ContainerHost passes that null through after the drop, while the preview passes undefined and takes a different path or throws. Both layouts should receive the same seed.
- evidence: read
- severity: low
- size: line
- cause: nullish coalescing replaces a valid strategy state
- confidence: sure

## Headless sticky clipping erases seams across visible gaps between frozen cells
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: In a grid with 40 px rows, mark the first and third cells in a column sticky on x and leave the middle one ordinary. Scroll until a non-sticky column seam lies beneath that column. The README's headless frozenBands and clipUnderBand path merges the frozen cells at y=0–40 and y=80–120 into a box covering y=0–120, erasing the seam in the middle row too. The React affordance layer clips each occupied interval and leaves the middle 40 px usable.
- evidence: read
- severity: medium
- fix: README.md, src/index.ts
- size: design
- cause: bounding rectangle discards gaps between sticky placements
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 6 -->
