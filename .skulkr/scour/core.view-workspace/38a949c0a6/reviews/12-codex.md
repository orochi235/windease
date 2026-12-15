## Trace initialization reads browser storage from core
- where: src/trace.ts:114 (readInitialConfig)
- scenario: Import core in a browser without WINDEASE_TRACE configured. Module initialization checks window and reads localStorage, even though the core boundary puts browser reads in adapters.
- evidence: read
- severity: low
- fix: CLAUDE.md
- size: design
- cause: browser configuration embedded in core initialization
- confidence: sure

## CSS rotate leaves published pane geometry facing the wrong direction
- where: src/view-dom.ts:127 (linearTransform)
- scenario: Put a container's layout element inside a wrapper styled with `rotate: 90deg`. The measured bounding box swaps width and height, but the matrix stays diagonal because the CSS rotate longhand is skipped. A pane on the left projects as if it remained on the left instead of moving to the top in focus navigation and drop-intent geometry.
- evidence: read
- severity: medium
- size: function
- cause: individual CSS rotation omitted from transform composition
- confidence: sure

## Fitting an SVG frame changes scale after the first observer delivery
- where: src/view-dom.ts:226 (observeFit)
- scenario: Pass a rendered 400×300 SVG frame and an 800×600 design to the exported adapter. The SVG has a client box, so the immediate callback can report 0.5. ResizeObserver reports the SVG graphics bounding box, which can be zero for an empty SVG or smaller when its drawing occupies only part of the viewport. The fit then jumps even though the frame has not resized.
- evidence: read
- severity: low
- size: design
- cause: initial and observed measurements use different SVG boxes
- confidence: likely

## Two axes on the same root pair share one seam ID
- where: src/workspace.ts:81 (seamId)
- scenario: A host declares horizontal and vertical seams between two partially overlapping roots it positions itself. Both resolve and have the same ID. With the x seam first, dragging the y handle looks up the x seam and applies dx instead of dy. The React handles also use the same key.
- evidence: read
- severity: low
- fix: src/workspace.test.ts, src/react/Workspace.test.tsx
- size: line
- cause: seam IDs omit the axis
- confidence: sure

## A workspace seam can resize a root outside the workspace
- where: src/workspace.ts:182 (resolveSeam)
- scenario: A headless host switches from a two-root workspace to one root while retaining its cached measurements and seam declarations. arrangeWorkspace emits the old seam even though one endpoint is absent from the current roots list. Dragging that handle still writes hints.size to the removed root if it is the sized endpoint and remains registered in the shared store.
- evidence: read
- severity: medium
- size: function
- cause: seam endpoint validation ignores workspace membership
- confidence: sure

## A stored workspace size can exceed its own ceiling before measurement
- where: src/workspace.ts:440 (arrangeWorkspace)
- scenario: A sidebar saved at 500px is restored with maxSize.w of 300px. Before the neighbor has a measurement, the seam contributes no geometry, leaving the axis maximum at Infinity. The arrangement hands the host 500px, then clamps to 300px only after measurement. The root's own ceiling is available on both passes.
- evidence: read
- severity: low
- size: line
- cause: upper bound seeded only from measured seams
- confidence: sure

## An armed workspace hide can commit through a new resize lock
- where: src/workspace.ts:285 (buryFor)
- scenario: In a throttled workspace whose seam sizes the left root, drag right until the right root's hide is armed. Set lock.resize on that right root and release before the lock publishes. Further drag deltas are refused, but AffordanceHandle only checks the right root's hide lock and commitBury checks the resize lock on the left root whose size it restores. The right root still hides even though the seam is now frozen.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/affordances.tsx, src/react/AffordanceHandle.tsx
- size: function
- cause: no live workspace seam validation at bury commit
- confidence: sure

The frozen commit has no `src/throttle.ts` entry. The six available listed files were read in full.

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 6 -->
