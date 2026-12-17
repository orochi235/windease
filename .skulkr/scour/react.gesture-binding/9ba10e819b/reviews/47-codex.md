## Revealing a pane with no focusable descendants leaves document listeners installed
- where: src/react/RevealHandle.tsx:154 (revealAndFocus)
- scenario: Hide a workspace sidebar containing only a nonfocusable Zone and static help text, then reveal it with Enter. The root receives fallback DOM focus, but its subtree has no focusable node. The supposedly finished handoff keeps its store subscription, whole-document mutation observer, and document listeners until unrelated input or teardown cancels them. It should finish after presenting the fallback when there is no model focus target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry conflates an absent focus candidate with a candidate awaiting presentation
- confidence: sure

## Reveal misses a pane that mounts late in a different shadow root
- where: src/react/RevealHandle.tsx:173 (revealAndFocus)
- scenario: Put the reveal button in the light DOM and reveal a sidebar whose already registered editor wrapper mounts into an existing open shadow root when Suspense resolves. If publication and the sidebar's visible-state commit happen before the editor mounts, retry cannot find the editor. The subsequent insertion is inside a shadow tree outside the button's ancestry and does not wake the observer. Focus should finish moving to the editor when that wrapper mounts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation observers cover the button's shadow boundaries only
- confidence: sure

## Workspace zoom applies a workspace-sized frame in the root's zoomed CSS pixels
- where: src/react/Workspace.tsx:716 (WorkspaceRoot)
- scenario: Set a WorkspaceRoot's style to `zoom: 1.25` and use the workspace zoom prop to expand it across an 800px workspace. The root retains its CSS zoom while receiving an inline width of 800px computed in the workspace's coordinate system, so the browser paints a 1000px box. The expanded root should fill the workspace's padding box at its measured on-screen size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root CSS zoom is retained while other root transforms are reset
- confidence: sure

## A responsive visibility change can leave the layout with no Tab entry
- where: src/react/focus/FocusProvider.tsx:353 (recompute)
- scenario: With two panes in a placed Container of explicit dimensions, focus the first pane and tab to a control outside the layout. A breakpoint changes only the first pane's CSS visibility to hidden. No DOM attribute, store state, or placement rect changes, so the visibility recompute never runs. The hidden pane retains tabIndex 0 and the second pane retains -1; pressing Tab skips the layout. The visible pane should become the entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roving tab entry updates depend on mutations or geometry changes
- confidence: sure

## F6 can select an inert pane behind a modal dialog
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: Open a native dialog with showModal() inside a pane, then press F6 from its content while another pane exists behind the dialog. The background wrapper still has boxes and no inert attribute, so visibility filtering can select it. The store focus changes but the browser refuses to move the caret outside the modal. Navigation should exclude wrappers made inert by the modal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility check recognizes explicit inert attributes only
- confidence: sure

## Flow panes rendered into open shadow roots have no navigation geometry
- where: src/react/focus/useFlowGeometry.ts:96 (measure)
- scenario: Add GeometryProvider and FocusProvider to the flow Zone with portaled Panels in src/react/sibling-order.test.tsx. The store knows both children and the focus adapter can find their wrappers, but childElementsForContainer uses light-DOM querySelectorAll, so neither produces a measured rect. F6 skips both panes and the initial Tab entry can be missing. Flow measurement should include the same rendered children the binding recognizes.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts
- size: function
- cause: flow measurement and observation stop at shadow boundaries
- confidence: sure

## Placed geometry subtracts scroll from a slot held by a CSS sticky frame
- where: src/react/focus/placement-scroll.ts:26 (placementScroll)
- scenario: Place a panel slot in a positioned sticky frame within a scrolling chrome wrapper, using the intervening-scroller arrangement exercised in src/react/Container.root-origin.test.tsx. Once the frame is stuck to the top, further scrolling keeps the slot on screen at the same Y. The published rect still subtracts the entire scroll delta, so directional navigation scores the pane above its on-screen position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: offset calculation assumes each scrolling ancestor fully translates the slot
- confidence: likely

## A suspended custom handle can keep dispatching after its binding is hidden
- where: src/react/affordances.tsx:178 (CustomAffordance)
- scenario: A custom Workspace handle binds a window release callback with watchRelease, then its enclosing Suspense boundary switches to a fallback during the drag. Suspense cleans up layout effects while preserving the subtree, so this wrapper's insertion-effect guard can remain true. The saved dispatch still reaches Workspace's live seam input and can write hints.size when the pointer is released over the fallback. Hiding the handle should invalidate the callback until it is visible again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: callback validity tracks insertion effects rather than visible layout lifetime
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

<!-- done: 8 findings, files read: 9 -->
