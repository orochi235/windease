## Importing core tracing reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the core in a browser with no trace override → initialization accesses window and reads localStorage even when tracing is disabled, crossing the documented core boundary. The browser entry point or a DOM adapter should own browser trace configuration.
- evidence: read
- severity: low
- size: function
- cause: browser configuration initialized in core
- confidence: sure

## A horizontal and vertical workspace seam for the same pair share an ID
- where: src/workspace.ts:81 (seamId)
- scenario: Declare an x seam and a y seam between the same two roots in a host where their boxes overlap, so both have cross-axis overlap → both handles are emitted with the same ID. Dragging the second handle dispatches against the first seam and reads the wrong delta or changes the wrong dimension. Each axis needs a distinct dispatch identity.
- evidence: read
- severity: medium
- size: design
- cause: seam identity omits the axis
- confidence: sure

## Clipping removes the seam needed to expand a zero-width root
- where: src/workspace.ts:341 (workspaceAffordanceClip)
- scenario: Resize a sidebar to 0px with its default zero floor and overshoot disabled. Supply a clip for the neighboring root, with both roots sharing their boundary and full height → resolveSeam accepts the zero-width sidebar, but clipping rejects the bridge and returns a zero-width intersection. The handle then vanishes and cannot grow the sidebar. The clipped handle should stay accessible from the visible side.
- evidence: read
- severity: medium
- size: function
- cause: clip bridging rejects a deliberately collapsed endpoint
- confidence: sure

## A workspace dispatch guard can invalidate the seam and still allow a write
- where: src/workspace.ts:618 (dispatchWorkspaceSeam)
- scenario: A headless host uses the typed permits callback to drain a pending layout update, which removes the sized root, and returns true for the proposed handle → dispatch uses the geometry it resolved before the callback and setHints throws for the removed root. If the update locks the root instead, dispatch resizes it despite the lock. The write should use a seam that is still valid after the callback.
- evidence: read
- severity: medium
- size: function
- cause: live seam validation runs before a reentrant callback
- confidence: sure

## A collapsed box loses CSS zoom on its zero-size axis
- where: src/view-dom.ts:135 (measuredScale)
- scenario: Put a resizable workspace inside an ancestor with CSS zoom: 2, drag the sized sidebar to zero width, then drag it open → the sidebar still has height but the width branch falls back to the transform matrix gain of 1, while the workspace measures 2. WorkspaceRoot therefore divides the requested width by a relative scale of 0.5 and opens twice as far on the first move. The scale on the collapsed axis should still include CSS zoom.
- evidence: read
- severity: medium
- size: function
- cause: fallback gain excludes CSS zoom
- confidence: sure

## Fitting to an inline span measures CSS sizes the browser ignores
- where: src/view-dom.ts:382 (contentBoxSize)
- scenario: Call observeFit with a text span whose stylesheet sets width and height while leaving it display: inline → the span has client rects, so the initial report fits to those CSS dimensions even though the span has no observable content box of that size. ResizeObserver does not report non-replaced inline elements, leaving the initial false scale in place.
- evidence: read
- severity: low
- size: line
- cause: initial content measurement ignores inline box rules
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
