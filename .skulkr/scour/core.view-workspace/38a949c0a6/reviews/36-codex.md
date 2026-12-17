## Seams on alternate axes share an ID and can dispatch to an inactive seam
- where: src/workspace.ts:81 (seamId), src/workspace.ts:602 (dispatchWorkspaceSeam)
- scenario: A responsive host declares the horizontal A–B seam first and the vertical A–B seam second. In the stacked breakpoint the horizontal seam has no cross-axis overlap and the vertical seam renders. Drag the displayed vertical seam → dispatch finds the first declaration by its shared ID, then rejects it for lacking geometry. The displayed seam should resize on its own axis. The armed-hide path also looks up the first declaration by the same ID.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: seam identity omits axis and sizing side
- confidence: sure

## A zero-width root cannot be reopened from a seam between separate clipped frames
- where: src/workspace.ts:342 (workspaceAffordanceClip)
- scenario: Put the two roots in separate overflow-hidden frames, with the sidebar frame following the width of its root. Drag a zero-floor sidebar to 0px while keeping it visible → its clip has zero width, so the gap-bridging branch returns an empty intersection. The handle vanishes after remeasurement and cannot reopen the sidebar or finish a hide there. A zero-floor pane still needs a handle at its retained edge, as it has without clips.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: a legitimate zero-width endpoint is treated as a fully obscured endpoint
- confidence: sure

## The rollback snapshot misses changes to pending turn order
- where: src/test-utils/store-state.ts:31 (captureStoreState)
- scenario: Start turns on panels A then B. Inside a transaction, replace A's turn with an immediate turn, then throw. The journal restores A's turn by reinserting it after B. The before and after captures compare equal because turns are read in node-map order, though a subsequent tick publishes B's frame before A's. Rollback comparisons should preserve the pending turn map's iteration order.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: line
- cause: pending turns are projected in node registration order
- confidence: sure

## Two seams can spend the same flexible pane's room before remeasurement
- where: src/workspace.ts:260 (workspaceSizing), src/workspace.ts:610 (dispatchWorkspaceSeam)
- scenario: A three-column workspace has 200px fixed sidebars and a 400px flexible center with a 200px minimum. The left seam sizes the left sidebar and the right seam sizes the right one. Dispatch moves that grow each sidebar by 150px before the next measurement → each seam independently sees 200px available and writes 350px, leaving only 100px for the center. The second drag should see that the center has only 50px left to give.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: design
- cause: resize limits use measured pair totals without accounting for pending writes on other seams
- confidence: sure

## Bordered SVG drop targets subtract the border twice
- where: src/view-dom.ts:277 (elementTransform), src/view-dom.ts:368 (layoutPointIn)
- scenario: Register an outer SVG with a 100×100 viewBox, drawn at 200×200 CSS pixels with a 4px CSS border, as a drop target. Its screen CTM already starts at the SVG viewport inside the border. A pointer 40 screen pixels into that viewport maps to 20 SVG units, then the generic HTML border correction subtracts 4 more and reports 16. The pointer should stay at 20 SVG units.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: the SVG viewport origin is treated as an HTML border-box origin
- confidence: likely

## Closed shadow slots hide transforms from drop coordinate conversion
- where: src/view-dom.ts:18 (composedParent), src/view-dom.ts:242 (linearTransform)
- scenario: A web component projects a light-DOM drop target into a slot inside a 90-degree rotated wrapper in a closed shadow root. The target's bounding rectangle includes the rotation, but its assignedSlot getter returns null for a closed root. The transform walk jumps to the host, misses the rotation, and interprets screen x/y as layout x/y instead of undoing the quarter turn.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts
- size: design
- cause: transform composition depends on traversing publicly visible slot ancestry
- confidence: likely

## A dispatch guard can invalidate the workspace seam before it writes
- where: src/workspace.ts:618 (dispatchWorkspaceSeam)
- scenario: A host passes the documented permits callback and uses it to acquire a resize lock before returning approval for a drag it has taken ownership of. The lock update commits, but workspace already checked the lock and still writes hints.size through setHints. A drag must respect the live resize lock at its write. A guard that removes the sized root can likewise turn a stale drag into a NodeNotFoundError.
- evidence: read
- severity: low
- fix: src/workspace.test.ts
- size: function
- cause: the callback runs between live validation and a setter that has no resize guard
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 7 -->
