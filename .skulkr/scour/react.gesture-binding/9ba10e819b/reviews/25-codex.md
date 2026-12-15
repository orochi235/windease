## Removing an active custom affordance leaves the container in resize mode
- where: src/react/affordances.tsx:178 (AffordanceLayer)
- scenario: A function renderer reports onActive(true) on press and its seam disappears when the host switches strategy or turns affordances off. The layer removes stale armed victims but never removes the active ID for the vanished custom handle, so Workspace keeps data-workspace-dragging set and descendants keep treating it as a resize.
- evidence: read
- severity: medium
- size: function
- cause: missing active-ID teardown
- confidence: sure

## A focused collapsed pane keeps the only pane tab stop
- where: src/react/focus/FocusProvider.tsx:263 (recompute)
- scenario: The host collapses an empty, focused panel-container to a nonzero 32px bar while a sibling remains open. The selected wrapper still exists and passes hasNavigableRect on size alone. The provider leaves the tab stop on the collapsed pane even though navigableLeaves excludes its collapsed rect and contains the open sibling.
- evidence: read
- severity: medium
- size: line
- cause: selected pane checks extent without collapse status
- confidence: sure

## F6 can focus a pane with no wrapper in its provider
- where: src/react/focus/FocusProvider.tsx:353 (onKeyDown)
- scenario: A custom chrome removes a pane wrapper while its strategy still publishes a placement, as in the focused-wrapper removal test. With model focus on another pane, F6 can resolve to the missing wrapper. The final optional-chain check accepts it, prevents the key's default action, and changes model focus without moving the DOM caret. Cycling should skip the missing wrapper just as it does when starting with no model focus.
- evidence: read
- severity: medium
- size: function
- cause: scope filtering only when model focus is absent
- confidence: sure

## Zoomed roots remain clipped by their smaller host frames
- where: src/react/Workspace.tsx:559 (WorkspaceRoot)
- scenario: Put a root in a positioned sidebar wrapper with overflow hidden, a hosting pattern supported by Workspace's nested-frame measurement. Zoom that root. Its absolute box is measured to span the workspace, but it still paints inside the sidebar's overflow clip, while the other roots are hidden.
- evidence: read
- severity: medium
- size: design
- cause: zoom changes the box without escaping its clipping ancestor
- confidence: sure

## A zoomed root keeps transforms supplied by its CSS class
- where: src/react/Workspace.tsx:561 (WorkspaceRoot)
- scenario: A host assigns a root a class that translates or scales its box in the ordinary workspace. Zoom strips the same transform when supplied through the style prop, but a class transform still applies to the newly measured zoom frame. For example, a root with transform: translateX(24px) in its class renders 24px to the right of the workspace padding box when zoomed.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: function
- cause: zoom resets only inline transform declarations
- confidence: sure

## Model focus cannot find panes rendered across a shadow boundary
- where: src/react/focus/domFocusAdapter.ts:14 (focusWrapper)
- scenario: A host portals a Panel through React into an open shadow root on a custom element inside FocusProvider. Focusing a control inside it updates store focus through the composed focusin path. After focus moves away, store.focusNode(panelId) cannot move the DOM caret back because querySelectorAll on the provider root never reaches the panel wrapper in that shadow root.
- evidence: read
- severity: medium
- size: function
- cause: wrapper lookup uses light DOM while ownership uses the composed tree
- confidence: sure

## Navigation geometry changes coordinate origin one level into nested flow
- where: src/react/focus/useFlowGeometry.ts:45 (measure)
- scenario: A placed group with a settle transition contains a flow group, which in turn contains another flow group with a focusable leaf. During the transition, the outer flow measurement projects its child from the placing strategy's target origin. The inner flow measurement ignores that already-published origin because its immediate parent lays out in flow, so refreshing geometry for an arrow key reports the leaf at the animated DOM position while its ancestor and placed cousins are at their target positions. A leaf moving across a sibling can therefore be scored on the wrong side.
- evidence: read
- severity: medium
- size: function
- cause: origin composition stops at an immediate flow parent
- confidence: likely

## Desktop corner hit padding steals clicks from the drawn straight edges
- where: src/react/affordance-hit.ts:77 (hitArea)
- scenario: Enable all desktop resize edges with the default hit padding. The northwest corner pads in both directions on both axes. Its invisible right and bottom strips overlap the drawn north and west handles, and the corner is later in the same-depth resize order, so a press on either overlapping straight edge starts a diagonal resize. The corner's extra reach should extend outward on each axis, as the cardinal edges already do on theirs.
- evidence: read
- severity: low
- size: function
- cause: corner edges have no per-axis outward direction
- confidence: sure

## Keyboard reveal can transfer focus to a child the layout withholds
- where: src/react/RevealHandle.tsx:38 (focusRevealed)
- scenario: Reveal a hidden workspace root whose shelf strategy runs in unplaced mode. Its first focusable child is an oversized item that cannot fit, and its second child fits. Shelf publishes unplaced IDs but implements no shownChildren hook. The reveal recursion takes the first visible lifecycle child, setting model focus on an item with no focus wrapper while the visible second child receives no caret.
- evidence: read
- severity: medium
- size: design
- cause: focus handoff assumes a missing visibility hook means all children are placed
- confidence: sure

## A nested store can overwrite another store's focus geometry
- where: src/react/focus/useGeometrySource.ts:98 (GeometryProvider)
- scenario: Wrap an outer store's FocusProvider and a nested store's FocusProvider in a shared GeometryProvider. Both stores use an editor ID, as the nested-provider focus test does. Their publishers write the same rect key even though the DOM focus scopes treat the editors as separate. useGeometrySource reads whichever rect was written last, so the outer editor can be scored at the inner editor's location or lose geometry when the inner renderer unmounts.
- evidence: read
- severity: medium
- size: design
- cause: registry keys omit store identity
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
<!-- done: 10 findings, files read: 8 -->
