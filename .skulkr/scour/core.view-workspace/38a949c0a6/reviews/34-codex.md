## Importing core tracing reads browser globals
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the core entry point in a browser with no trace environment variable → module initialization reads window and browser storage even when runtime tracing is unused. Browser configuration belongs in a DOM adapter so the core import stays independent of browser APIs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: browser trace bootstrap in core
- confidence: sure

## Two seam axes for one root pair share a dispatch ID
- where: src/workspace.ts:82 (seamId)
- scenario: A host with two overlapping free-positioned roots declares an x seam and a y seam for the same ordered pair → both handles are emitted with the same ID. Dragging the y handle resolves the first (x) seam, so a pure dy writes nothing. Bury validation can also resolve the wrong axis. Each emitted handle needs to address its own seam.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/workspace.test.ts, src/react/Workspace.test.tsx
- size: function
- cause: axis omitted from seam identity
- confidence: sure

## A dispatch guard can lock a root and the same drag still resizes it
- where: src/workspace.ts:618 (dispatchWorkspaceSeam)
- scenario: Start with an unlocked seam and pass a dispatch guard that enables lock.resize on one endpoint and returns true → setHints still writes the drag's size because lock and geometry were resolved before the guard ran. The public guard can synchronously change the store. The write must respect the live resize lock after that callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live seam validation precedes caller callback
- confidence: sure

## Opposite 3D turns collapse an otherwise flat layout frame
- where: src/view-dom.ts:253 (linearTransform)
- scenario: A layout shell uses rotateY(-90deg) inside a wrapper with rotateY(90deg) and transform-style: preserve-3d → the turns cancel on screen, but the code drops the depth components before multiplying and gets a zero horizontal gain. elementTransform then publishes a zero horizontal gain even though the shell has its full screen width, collapsing projected focus geometry.
- evidence: read
- severity: low
- fix:
- size: design
- cause: 3D transforms projected before composition
- confidence: sure

## A rotated frame maps an SVG viewport at its viewBox scale twice
- where: src/view-dom.ts:484 (contentRectMapper)
- scenario: Map an inline SVG with a 100 by 100 CSS viewport and viewBox="0 0 50 50" inside a rotated frame → mapElement combines the CSS border-box extent of 100 with getScreenCTM's gain of 2, which maps user units. It reports a 200 by 200 element in the frame even though the viewport covers 100 by 100. The size and transform must use the same coordinate space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: SVG user-space transform applied to CSS box dimensions
- confidence: sure

## Rollback state capture loses the order of pending turns
- where: src/test-utils/store-state.ts:31 (captureStoreState)
- scenario: Register A then B and schedule otherwise identical turns in B-then-A order or A-then-B order → captureStoreState gives the same turns value because it enumerates the node map. tick advances the turns in their own map order, which determines which node's listener can retarget the other before it is sampled. A rollback check using these captures would miss a change in turn order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: turn entries captured in node order
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 7 -->
