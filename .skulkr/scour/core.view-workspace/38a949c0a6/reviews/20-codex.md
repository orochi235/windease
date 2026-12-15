## Core tracing reads browser storage during import
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Import core in a browser with no WINDEASE_TRACE override → core probes window and reads localStorage during module initialization. Browser trace configuration belongs in a DOM adapter under the core's DOM boundary.
- evidence: read
- severity: low
- fix: src/trace.ts, browser trace initialization adapter and its entry point
- size: design
- cause: browser configuration loaded from core
- confidence: sure

## Restoring an emit spy can silently stop an active event recorder
- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Use the tested order of installing an emit spy before creating a recorder. Restore the spy while the recorder is still active, then register a node → restoring the prototype method removes the recording wrapper, and the live recorder misses the event. A later call to recordEvents repairs forwarding but cannot recover the missing event. The original recorder should stay active until stop().
- evidence: read
- severity: low
- fix: src/test-utils/record-events.ts, src/store/events.ts
- size: design
- cause: capture shares the replaceable emit method with spies
- confidence: sure

## Geometry treats transforms on non-replaced inline elements as applied
- where: src/view-dom.ts:178 (linearTransform)
- scenario: Call elementScale on an ordinary inline span styled with transform: scaleX(-1), such as a custom text grip with a flip style shared with block grips → the browser leaves the inline span unreflected, but measuredScale reads the sign from its computed matrix and reports a negative x scale. Pointer deltas converted with that scale run backward. The matrix walk should exclude transforms on boxes to which CSS transforms do not apply.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: computed transform used without checking box transformability
- confidence: sure

## Mapping a rotated workspace's screen rectangles puts seams in the wrong layout positions
- where: src/view-dom.ts:318 (contentRectMapper)
- scenario: Mount a 600 × 300 Workspace with two 300 × 300 roots side by side under a 90-degree CSS rotation → the two root screen boxes stack vertically. measureWorkspace maps their screen rectangles back using only width and height ratios and leaves them stacked in workspace coordinates. The horizontal-axis seam then has no cross-axis overlap and disappears, even though the CSS layout still has a shared edge. The mapping must account for the composed transform and preserve the roots' local geometry.
- evidence: read
- severity: low
- fix: src/view-dom.ts, src/react/Workspace.tsx
- size: design
- cause: rectangle mapper uses only independent axis scales
- confidence: sure

## The frozen identity view exposes writable fields
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: Initialize a mutable View with the exported IDENTITY_VIEW and assign its x on the first pan → TypeScript accepts the assignment and the frozen object throws at runtime. The constant's type should expose its frozen fields as readonly.
- evidence: read
- severity: low
- fix: src/view.ts
- size: design
- cause: frozen object asserted as a mutable View
- confidence: sure

## A resize lock on one hidden neighbor can strand another hidden root
- where: src/workspace.ts:129 (resizeLocked)
- scenario: Arrange a full-height sidebar with two stacked neighbors and hide both neighbors, with both x seams sizing the sidebar and opting into hide. Keep the lower neighbor resize-locked and the upper one unlocked. The sidebar can keep a visible edge, but the upper neighbor gets no reveal handle and a held reveal is refused because reveal mode includes the locked lower neighbor in its check. Revealing the upper neighbor should leave the lower neighbor hidden and its size untouched.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: reveal checks locks on seams whose other endpoint stays hidden
- confidence: sure

## Both axes of the same root pair share one resize handle ID
- where: src/workspace.ts:81 (seamId)
- scenario: In a host with overlapping root cards, declare an x and a y seam for the same ordered pair to size both axes. Their boxes have cross-axis overlap for both seams, so arrangeWorkspace emits two handles with the same ID. A y drag on the second handle resolves to the first x seam and ignores dy, or a diagonal gesture changes width instead of height. Each emitted handle should dispatch to its own axis.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: function
- cause: seam identity encodes endpoints only
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

`src/throttle.ts` is absent from both the working tree and the frozen commit `9bf75162d50a6b2c839d3d6eb7b0a532c793a207`.

<!-- done: 7 findings, files read: 6 -->
