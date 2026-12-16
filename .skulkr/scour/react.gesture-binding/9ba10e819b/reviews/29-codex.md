## A closed shadow editor can trigger pane navigation with its editing keys
- where: src/react/focus/FocusProvider.tsx:318 (FocusProvider)
- scenario: Mount a web component's closed shadow editor on a pane wrapper and focus its input. Arrow and Home/End events that escape the shadow root expose the wrapper as the first element in the composed path, so the binding treats the event as a wrapper keystroke and can move or reorder a pane while the user edits text.
- evidence: read
- severity: medium
- size: design
- cause: retargeted keyboard event mistaken for wrapper focus
- confidence: likely

## Unavailable DOM targets can block directional navigation to reachable panes
- where: src/react/focus/FocusProvider.tsx:381 (FocusProvider)
- scenario: Render two FocusProviders under one GeometryProvider for the same store. With the current pane and a farther right pane in the first scope and a nearer right pane in the second, Right can select the nearer pane from shared geometry and then discard it when its wrapper fails the scope check. F6 filters before selecting and can still reach the farther pane in scope.
- evidence: read
- severity: medium
- size: function
- cause: DOM eligibility checked after directional selection
- confidence: sure

## A fixed viewport slot inherits scroll offsets from ancestors it does not scroll with
- where: src/react/focus/placement-scroll.ts:18 (placementScroll)
- scenario: A custom pane wrapper uses position fixed inside a scrolling shell with no transformed or otherwise fixed-position containing ancestor. Its offsetParent is null. Scrolling the shell leaves the pane's DOM position fixed but placementScroll subtracts the shell's scroll from its published geometry, moving its keyboard navigation target.
- evidence: read
- severity: low
- size: function
- cause: viewport containing block treated as an in-flow slot
- confidence: sure

## Focus lookup misses pane wrappers assigned through shadow slots
- where: src/react/focus/domFocusAdapter.ts:27 (findInFocusScope)
- scenario: A custom element projects light-DOM panes into a slot inside a FocusProvider mounted in its open shadow root. A slotted pane's focusin can update store focus because focusOwner walks its assigned slot, but reverse lookup never visits the slot's assigned elements, so programmatic focus and navigation cannot find that pane.
- evidence: read
- severity: low
- size: function
- cause: composed ancestry check paired with light-DOM-only candidate traversal
- confidence: sure

## Zoom leaves a root clipped by its positioned host frame
- where: src/react/Workspace.tsx:117 (measureZoomFrame)
- scenario: Place a WorkspaceRoot inside a position-relative, overflow-hidden row that occupies half the workspace, then zoom that root. The calculated absolute box spans the workspace but still has the row as its containing block and overflow clip, so the other half stays blank while the other roots are withheld.
- evidence: read
- severity: medium
- size: design
- cause: zoom box is resized inside the original clipping ancestor
- confidence: sure

## Changing a custom workspace handle's identity leaves its former victim marked
- where: src/react/affordances.tsx:225 (AffordanceLayer)
- scenario: A function-form workspace seam renderer calls onArm while an overshoot is armed. The host switches the same seam from sizing its before root to sizing its after root. The seam ID stays the same, but its sized child changes the gesture key and replaces the renderer. The old victim stays marked because the layer prunes armed state by ID.
- evidence: read
- severity: low
- size: function
- cause: active and armed bookkeeping use different handle identities
- confidence: sure

## Ancestor scrolling leaves flow geometry stale until an explicit refresh
- where: src/react/focus/useFlowGeometry.ts:87 (useFlowGeometry)
- scenario: Put a flow Zone inside an independently scrolling host frame next to another root and use the exported geometry source for a host focus command. Scrolling the frame moves the flow panes without resizing them or mutating the Zone subtree. The scroll listener on the Zone never sees an event on its ancestor, so rectOf still reports the pre-scroll position. The built-in key path refreshes the registry first, while a consumer reading rectOf gets the stale result.
- evidence: read
- severity: medium
- size: function
- cause: scroll observation limited to the measured subtree
- confidence: sure

## Keyboard reveal can give up before throttled children mount
- where: src/react/RevealHandle.tsx:78 (revealAndFocus)
- scenario: Reveal a hidden zone in a store configured to hold a show transition for 500 ms. Its focusable child wrappers are absent while its layout is unpublished. The keyboard reveal stops looking after ten animation frames, so the zone eventually opens without transferring focus to its children. A visible workspace root fallback also cannot be found while its published wrapper is hidden for the full polling window.
- evidence: read
- severity: medium
- size: function
- cause: frame-limited focus retry independent of store publication
- confidence: likely

## A selected pane mounted late inside an open shadow root can miss DOM focus
- where: src/react/focus/FocusProvider.tsx:300 (FocusProvider)
- scenario: A host has already registered two panes and focuses the second while its chrome is still loading. Its wrapper later mounts through a portal into an existing open shadow root beneath the provider, without a further store write. The immediate and post-commit focus attempts can both precede the mount. The recovery observer watches only the provider's light DOM, and the geometry subscription only recomputes the Tab stop, so the pending selection can remain absent from DOM focus.
- evidence: read
- severity: low
- size: function
- cause: mount recovery observer does not cross shadow boundaries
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

<!-- done: 9 findings, files read: 9 -->
