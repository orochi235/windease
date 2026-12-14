## A workspace seam survives when one of its roots is docked into a container
- where: src/react/Workspace.tsx:131 (arrangementKey)
- scenario: Keep a WorkspaceRoot box mounted and call moveNode to dock its unpinned root into another container. Its lifecycle, hints, and lock bits can all stay the same, so the workspace keeps the cached seam even if it re-renders with the same props and measurements. Dragging the stale seam does nothing because dispatch checks membership against truth. The seam should disappear when the node stops being a root.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: membership missing from arrangement key
- confidence: sure

## A left-opening reveal handle can cover the entire neighboring reveal handle
- where: src/react/RevealHandle.tsx:220 (RevealHandle)
- scenario: Hide the last two panes in a full horizontal strip with neighbor resizing and overshoot hide. The strategy emits consecutive 4px left-opening reveal handles; with the default 4px hit pad, the later button extends over the earlier button's entire visible strip. Both have the same z-index, and the later button wins pointer hits there, so the earlier pane cannot be dragged open. Each visible grip should take precedence over its neighbor's hit padding.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/affordance-hit.ts
- size: function
- cause: one-sided hit padding overlaps an adjacent grip at equal depth
- confidence: sure

## A scrolled sticky seam forgets which pane sizes to restore after hiding
- where: src/react/affordances.tsx:188 (AffordanceLayer)
- scenario: In a scrolling strip with a sticky pane, neighbor resizing, and overshoot hide, scroll until the sticky seam has a nonzero offset. Drag that seam past a pane's floor and release to hide it. The translated dispatch drops the written set, so the hide restores none of the sizes the drag wrote. Showing the pane brings it back with the drag's resized placement instead of its original size.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: line
- cause: dispatch wrapper drops the write-tracking argument
- confidence: sure

## The first keyboard resize can pull focus off the seam
- where: src/react/focus/FocusProvider.tsx:191 (FocusProvider)
- scenario: Focus a pane, Tab to a sibling resize separator, then press an arrow that changes its size. The separator has no enclosing pane wrapper, so the existing model selection stays put. The resize notifies the store, and the provider uses its subtree-wide caret flag to refocus the selected pane. Subsequent arrows navigate the pane instead of resizing the separator, and the separator's blur cancels its keyboard gesture. Keep the caret on the separator while it is operating.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: caret recovery treats focus on any control in the subtree as displaced pane focus
- confidence: sure

## Updating the store can steal focus from inputs in a nested non-focusable zone
- where: src/react/focus/domFocusAdapter.ts:57 (createDomFocusAdapter.present)
- scenario: Put an input inside a plain nested Zone within a focusable Panel. Focusing the input selects the Panel because FocusProvider walks past the Zone. On the resulting presentation or an unrelated store update, the adapter compares the input's nearest data-node (the Zone) with the Panel and focuses the Panel wrapper instead. The input should keep its caret because it already belongs to the selected Panel.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/domFocusAdapter.ts
- size: function
- cause: DOM focus preservation and model focus adoption resolve ownership differently
- confidence: sure

## Returning to a pane before focus publishes can send the caret back to the pane just left
- where: src/react/focus/FocusProvider.tsx:96 (FocusProvider)
- scenario: With a throttled store using notifyMs, start with A focused and published. Focus B and then return to A before B publishes, such as when returning from a temporary focus target. The second focusin sees published A and skips the write even though truth is B. When B publishes, the provider moves the caret back to B. The second focusin should compare against the current model selection.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: line
- cause: imperative focus adoption compares against published focus
- confidence: sure

## A selected pane that mounts later never receives the initial focus request
- where: src/react/focus/FocusProvider.tsx:200 (FocusProvider)
- scenario: Set model focus before mounting FocusProvider, and render the selected pane's Container only after lazy content is ready. The initial presentation and its immediate post-commit retry both run without the wrapper. Mounting the wrapper publishes geometry but does not create another presentation request, so the model remains selected while the caret stays where it was.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus request is cleared before its target mounts
- confidence: sure

## Keyboard navigation resolves against panes the binding cannot present
- where: src/react/focus/FocusProvider.tsx:284 (FocusProvider)
- scenario: A navigation policy returns a focus-capable pane under a workspace root currently withheld by zoom. The store still considers the pane visible. A normal arrow rejects it after resolving, while Shift plus the same arrow can accept it as a reorder or reparent destination. A policy can also select a node from a root with no rendered wrapper at all, which bypasses the ordinary arrow's optional-chain check and leaves model focus without a DOM target. Both paths should use the binding's set of reachable panes.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/focus/resolve.ts, src/move.ts
- size: function
- cause: DOM reachability is checked late on only one keyboard path
- confidence: sure

## Nested flow geometry drops the offset between pane chrome and its child container
- where: src/react/focus/useFlowGeometry.ts:45 (useFlowGeometry)
- scenario: In panel chrome rendered by a placed Container, put a header above a nested flow Container for the same panel ID. The registered parent rect starts at the top of the panel, while the measured flow element starts after the header. Subtracting the flow element's own top and adding the registered panel top shifts its children's published positions up by the header height. Directional navigation across panels can then score the wrong child. The geometry should retain the content box's offset within its pane.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: flow element treated as the same box as the published node wrapper
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 9 findings, files read: 8 -->
