## Importing the headless core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: A browser application imports the core for its arithmetic and store APIs with no trace configuration. Module initialization reads window and calls localStorage.getItem before the application enables tracing. The core should leave browser configuration reads to an adapter so importing it remains independent of browser APIs.
- evidence: read
- severity: medium
- fix: src/index.ts, a browser adapter
- size: design
- cause: browser trace bootstrap lives in the core module
- confidence: sure

## Axis-aligned transforms lose scale when a layout box has zero extent on an axis
- where: src/view-dom.ts:68 (measuredScale)
- scenario: A 200px-wide flex panel collapses to width 0 while keeping its height under an ancestor with transform: scale(2). Its composed matrix still provides an x gain of 2, but elementTransform takes the positive axis-aligned path and measuredScale substitutes 1 for x. Mapping a point 20 screen pixels from the origin yields 20 layout pixels instead of 10.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: the measured fallback discards the available matrix gain
- confidence: sure

## Workspace mapping changes a scaled child's dimensions when an ancestor rotates
- where: src/view-dom.ts:421 (contentRectMapper.mapElement)
- scenario: A workspace root is 200px wide and has transform: scale(0.5) about its center. The mapper reports the 100px footprint with an axis-aligned wrapper. Add a 90-degree rotation to the wrapper and the mapper recovers the correct center but substitutes the child's 200px untransformed width. The workspace then measures the wrong edges and sizes for the seam.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: rotated mapping drops the child's transform relative to the wrapper
- confidence: sure

## Fit reports a usable frame size for a display-none element
- where: src/view-dom.ts:333 (contentBoxSize)
- scenario: Mount a fitted Container in a hidden tab whose frame has width: 800px and height: 600px. clientWidth and clientHeight are zero because there is no box, while computed style can still expose the declared pixel sizes. observeFit's immediate report can produce a nonidentity fit (or infer a phantom scrollbar and report another wrong size) before any ResizeObserver delivery. The initial fit should use zero available space until the tab has a box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: declared dimensions substitute for an absent layout box
- confidence: sure

## Two different seams for the same pair of roots share an event ID
- where: src/workspace.ts:83 (seamId)
- scenario: A host with two overlapping workspace panes declares an x resize seam and a y resize seam for the same ordered pair to resize the first pane's width and height independently. Both handles are emitted because the panes overlap on both axes. Dragging the y handle is routed to the first declaration, so a vertical-only event does nothing and a diagonal event can alter width. An event should address the handle that emitted it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam identity omits the axis and sizing side
- confidence: sure

## A resize seam can still commit after both root clips exclude its handle
- where: src/workspace.ts:202 (resolveSeam)
- scenario: A host measures adjacent roots with a seam at x=250 and then scrolls an overflow frame so the visible clips end at x=200 while the measured pane boxes still overlap the seam's cross axis. The core still emits the resize seam, accepts a retained drag, and can approve a retained bury at its floor. The React adapter clips away the handle, and the core already uses the clip to invalidate reveals in the same situation. A fully clipped resize handle should also be unavailable while its panes still contribute to the sizing budget.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip visibility is checked for reveals only
- confidence: sure

## Files read
src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
