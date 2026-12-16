## A workspace seam disappears between separately clipped panes with a CSS gap
- where: src/react/Workspace.tsx:351 (affordanceClip)
- scenario: Give two side-by-side roots separate overflow-hidden frames with an ordinary 8px CSS grid gap between the frames. The workspace calculates the seam at the midpoint of the gap, but intersecting the two frame clips gives zero width and the layer drops the seam. The seam should remain operable in the host's gap, as it does with unclipped frames.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: intersecting clips on the seam's travel axis
- confidence: sure

## Custom workspace drag callbacks can resize a replacement store
- where: src/react/affordances.tsx:179 (CustomAffordance)
- scenario: A custom workspace seam registers window drag listeners on pointerdown and captures that render's dispatch callback. Switch the Provider to a fresh store with the same root IDs and seam while the pointer is held. The custom affordance stays mounted under the same key and the old callback forwards into Workspace's latest input, resizing the new document. A drag that began in the old store should end before it can affect a different store.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: gesture identity omits the store binding
- confidence: sure

## Keyboard reveal retains its subscription and document listeners after unmount
- where: src/react/RevealHandle.tsx:101 (revealAndFocus)
- scenario: With throttled lifecycle publication, activate a workspace reveal by keyboard, then have the host unmount the workspace programmatically before publication. The store subscription and document listeners stay installed while the pending reveal waits for publication or new input, retaining the old workspace and its button after teardown.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/focus/FocusProvider.tsx
- size: function
- cause: retry has no lifetime check on the captured focus scope
- confidence: sure

## Workspace silently drops a custom seam's dispatch permission check
- where: src/react/Workspace.tsx:580 (Workspace)
- scenario: A renderer shared between Container and Workspace passes a fourth dispatch argument returning false to veto a live drag sample. Container consults it. Workspace discards it and writes the requested size anyway. The same omission prevents the live-seam probe used by the repository's CustomSeam story from receiving a seam when used under Workspace.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: Workspace implements only the first two arguments of the shared dispatch contract
- confidence: sure

## Shift-arrow can move a pane toward a target that plain arrow skips
- where: src/react/focus/FocusProvider.tsx:416 (onKeyDown)
- scenario: Put three placed panes in a row, with the middle pane hidden by CSS visibility on its wrapper or an ancestor. Plain Right from the left pane skips the middle one and focuses the right pane. Shift+Right gives resolveMove the unfiltered geometry and instead reorders into the middle pane's slot, contrary to the documented shared destination rule.
- evidence: read
- severity: medium
- size: function
- cause: move and navigation receive different geometry
- confidence: sure

## CSS display suppression leaves the layout's only pane tab stop on a hidden wrapper
- where: src/react/focus/domFocusAdapter.ts:73 (isVisibleFocusTarget)
- scenario: Focus a placed pane, then apply display:none to its custom parent frame while another pane remains visible. The placed strategy can still report the selected pane's positive rect, and computed visibility still says visible. FocusProvider keeps tabIndex 0 on the hidden pane and the remaining pane at -1, so Tab skips the layout.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus eligibility checks visibility without checking whether a wrapper renders
- confidence: sure

## Moving the caret into a nested shadow focus scope can leave the outer scope owning it
- where: src/react/focus/FocusProvider.tsx:207 (onOut)
- scenario: Programmatically move focus from an outer pane into a nested FocusProvider inside an open shadow root, with the shadow host in the outer scope. The outer focusout sees relatedTarget retargeted to that host and keeps caretOurs true. The outer focusin ignores the target in the nested scope. On an unrelated update to the outer store, its subscription can pull DOM focus back to the previously selected outer pane.
- evidence: read
- severity: medium
- size: function
- cause: caret ownership trusts the retargeted focusout destination
- confidence: sure

## Flow geometry stays stale when a media query moves fixed-size panes
- where: src/react/focus/useFlowGeometry.ts:87 (useFlowGeometry)
- scenario: A fixed-size flow shell contains two equally sized panes whose flex order reverses at a viewport media-query breakpoint. Resize the browser across that breakpoint without rendering React. The shell and the panes keep their dimensions, and no DOM attributes or scroll offsets change. A consumer reading the exported useGeometrySource still sees the old positions until another event causes a measurement. FocusProvider's explicit refresh on keydown bypasses this stale state for its own keys.
- evidence: read
- severity: low
- size: function
- cause: flow binding observes element dimensions and mutations but omits viewport resize
- confidence: sure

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
