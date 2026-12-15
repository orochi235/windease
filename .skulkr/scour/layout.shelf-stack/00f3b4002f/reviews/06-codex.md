## A single reverse drag can leave the original pane armed at the opposite clamp
- where: src/layout/seam-bury.ts:74 (trackBury)
- scenario: A strip seam has 60px of overshoot at max and an 80px range. One 100px pointer move toward min reaches that clamp and contributes `excess = -20`, leaving `next = +40`. With the standard 24px threshold, releasing can still hide or destroy the max pane even though the seam just traversed its whole range toward min. The reverse travel should at least disarm the original pane.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.test.ts
- size: function
- cause: the clamp-crossing branch skips unwinding the previous overshoot with in-range travel
- confidence: sure

## A placement controller can make a hide commit throw after sizes have been restored
- where: src/layout/seam-bury.ts:210 (commitBury)
- scenario: In a strip with an uncontrolled pane followed by a controlled pane, drag their seam with overshoot set to hide. The controlled pane's synchronous placement callback may accept the restored size and switch the pane to a protected state with `store.setLock(victim, { hide: true })`. The earlier uncontrolled size restore has already happened when the final `hideNode` throws `LockedError`, leaving the victim visible and the transaction partially applied.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: synchronous placement notifications run between store mutations and can invalidate preflight checks
- confidence: sure

## Live split preview lays out the dragged pane with hints its committed wrapper does not carry
- where: src/layout/split-preview.ts:36 (splitPreviewPlacements)
- scenario: Drag a pane with `hints.turn: 90` and a rectangular preferred size into a strip that uses live split previews and `drop.wrap` to put incoming panes in stacks. The preview gives the source's turn directly to the prospective strip, which reserves a rotated footprint. The committed strip lays out the new stack wrapper, which copies the preferred size but drops the turn. The preview shows rotated geometry in a slot that becomes unrotated on release.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/react/dnd/useDropPreview.ts, src/dnd/structuralDrop.ts
- size: design
- cause: the preview always models the original child instead of projecting the configured split wrapper
- confidence: sure

## Frozen bands can hide an entire seam through an uncovered gap
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: A grid has a frozen row-number cell in the first and third rows of one column, with an ordinary cell in between. A headless host follows the README and passes `frozenBands` to `clipUnderBand` for a column seam that scrolls beneath those cells. The bounding rectangle covers all three rows and clips away the seam in the open middle row. The React binding keeps the individual rectangles and correctly leaves that stretch grabbable.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: an axis-aligned union bounds disconnected sticky cells as if the gaps were covered
- confidence: sure

## A horizontal seam hide can revert an independent height update
- where: src/layout/seam-bury.ts:201 (commitBury)
- scenario: A horizontal strip pane starts with `size: { w: 200, h: 90 }`. A seam drag writes its width down to 80px. Before release the host patches that pane to `size: { w: 80, h: 120 }`, retaining the live width and updating its stored height. The hide commit sees the pane in the gesture's write set and restores the entire original size. It should restore the gesture's width while preserving the host's 120px height.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/container-host/placement.ts
- size: design
- cause: the write set records pane IDs without recording the fields and axes the gesture changed
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 6 -->
