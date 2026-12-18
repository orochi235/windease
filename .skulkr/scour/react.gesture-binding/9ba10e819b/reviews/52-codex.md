## Keyboard reveal leaves a document-wide focus retry watching a pane with only hidden focusable descendants
- where: src/react/RevealHandle.tsx:201 (revealAndFocus)
- scenario: Reveal a hidden group whose only focus-capable child is also hidden. Showing the group leaves the child hidden. The target search rejects it, but hasFocusCapability counts it, so the retry remains subscribed to the store and observing DOM changes until an unrelated focus, key, pointer, or teardown event cancels it. The completed reveal has no descendant to focus.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx
- size: function
- cause: retry eligibility ignores descendant visibility
- confidence: sure

## A pending keyboard reveal survives workspace unmount inside a FocusProvider
- where: src/react/RevealHandle.tsx:162 (revealAndFocus)
- scenario: With a throttled store and imperatively registered roots, activate a workspace reveal by keyboard and unmount the Workspace before publication while retaining its enclosing FocusProvider and store. The connected provider is the only scope checked for teardown. No revealed root can mount in the removed workspace, yet the store subscription, document listeners and mutation observer remain attached until an unrelated cancellation event.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx, src/react/affordances.tsx
- size: design
- cause: retry lifetime follows DOM scope instead of binding ownership
- confidence: sure

## Custom desktop actions retained through replacement can act on the new pane
- where: src/react/affordances.tsx:306 (AffordanceLayer)
- scenario: A custom desktop close button captures dispatch on press and calls it on release. Unregister the panel and register another under the same ID within one store transaction between those events. The parent's lifecycle, strategy, and close affordance ID all stay the same, so the custom binding keeps the callback live. The click snapshots the replacement pane's lifecycle at dispatch and closes or requests close on that pane. The built-in button compares against the lifecycle at press and rejects this sequence.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: custom binding identity omits the affordance's pane lifecycle
- confidence: sure

## Flow geometry misses slot changes in the shadow tree that contains the container
- where: src/react/focus/useFlowGeometry.ts:185 (useFlowGeometry)
- scenario: Render a flow zone inside an open shadow root with a named slot inside the zone, and project a focusable pane from the host's light DOM. Change that pane's slot to an unfilled name. The zone's element and its child list do not change, and its shadow root is an ancestor rather than a descendant shadow root discovered by flowPaneElements. The hook misses slotchange there and keeps observing and publishing the old child set unless another event happens to remeasure it. A slot reassignment should update which panes have geometry.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: slot listeners cover descendant shadow hosts only
- confidence: sure

## Restoring a snapshot can leave the DOM caret on a pane that lost model focus and its focus capability
- where: src/react/focus/domFocusAdapter.ts:202 (createDomFocusAdapter)
- scenario: Focus an imperative Container pane, then restore a snapshot into the same store that keeps the pane ID and placement but omits its focus capability and has no focused ID. React can keep the same DOM wrapper and content mounted. FocusProvider asks the adapter to clear focus, but focusOwner only counts nodes that can focus in the new store state. It returns null for the active pane, so the caret remains in the previously selected pane even though the model has cleared it.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/domFocusAdapter.ts
- size: function
- cause: clearing focus uses new capabilities to identify the previous caret
- confidence: sure

## A zoomed workspace can stop shrinking as a flex item
- where: src/react/Workspace.tsx:680 (Workspace)
- scenario: Put Workspace in a horizontal flex row as a flexible item with its default automatic minimum width, and use roots with a small min-content width. Zoom while the row is wide, then narrow the row. Size containment substitutes the workspace's last used content width as its intrinsic width, which can raise the flex item's automatic minimum to the old wide size. The workspace and zoomed root then overflow a row that the same workspace could fit before zooming.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: cached used size also becomes an intrinsic minimum
- confidence: likely

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 6 findings, files read: 9 -->
