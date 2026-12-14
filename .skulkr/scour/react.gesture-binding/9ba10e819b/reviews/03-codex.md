## Affordance ordering retains every retired handle ID
- where: src/react/affordances.tsx:110 (AffordanceLayer)
- scenario: A long-lived desktop opens and closes windows with unique node IDs. Each window's title band and controls add IDs to the map. Closing the windows removes their handles but leaves all of their IDs in the layer, so memory tracks the total number of windows opened over the session instead of the handles still present.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: ordering cache never evicts retired IDs
- confidence: sure

## A secondary mouse button can reveal a hidden pane
- where: src/react/RevealHandle.tsx:129 (RevealHandle.onPointerDown)
- scenario: Right-press the reveal grip, move in the opening direction past the threshold, and release. The secondary press starts and captures a gesture, and the window release handler commits it. A secondary-button interaction should leave the pane hidden.
- evidence: read
- severity: low
- fix: src/react/RevealHandle.tsx
- size: line
- cause: missing primary-button check
- confidence: sure

## Another pointer can replace or steer an active reveal
- where: src/react/RevealHandle.tsx:129 (RevealHandle.onPointerDown), src/react/RevealHandle.tsx:168 (RevealHandle.onPointerMove)
- scenario: Drag a hidden pane's grip with one finger and put another finger on the same grip. The second down cancels and replaces the first gesture, and moves from either captured finger then change the same travel accumulator. Releasing the second finger can reveal the pane using motion from the first, whose release is now ignored.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx
- size: function
- cause: pointer identity tracked only for release
- confidence: sure

## A background floating pane's handle intercepts presses on the foreground pane
- where: src/react/affordance-hit.ts:12 (AFFORDANCE_BASE), src/react/affordance-hit.ts:74 (hitArea)
- scenario: Overlap two ordinary floating panes so the front pane's body covers the rear pane's drag band. Both panes and the rear handle have z-index 1, but the separate affordance layer comes later in DOM order. Pressing the visible front pane over that band begins dragging the covered rear pane.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts, src/react/affordances.tsx, src/react/Container.tsx, src/react/presets.tsx
- size: design
- cause: child handles stack independently of their pane
- confidence: sure

## A reveal can throw after the pane has already been shown
- where: src/react/RevealHandle.tsx:58 (RevealHandle), src/react/RevealHandle.tsx:184 (RevealHandle.onKeyDown)
- scenario: With lifecycle publication throttled, activate a reveal with Enter and press Enter again before the hidden record publishes as visible. The still-mounted button calls showNode a second time, which rejects the visible-to-visible transition. The same race occurs if the host shows the pane during an armed drag. Repeated activation should be harmless.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: reveal commit does not revalidate target lifecycle in truth
- confidence: sure

## Inline root dimensions prevent workspace zoom from filling the workspace
- where: src/react/Workspace.tsx:281 (WorkspaceRoot)
- scenario: Give the root its ordinary width through the supported style prop, for example width: 240, and zoom it in a 900px workspace. WorkspaceRoot retains the inline width in zoomed state, so it wins over the shipped zoom rule's width: auto and the root remains 240px wide while the other roots disappear.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: zoom state retains host inline sizing
- confidence: sure

## A nested workspace hides an ancestor's active resize signal
- where: src/react/Workspace.tsx:216 (Workspace)
- scenario: Render a workspace inside a resizable container pane, with independent root zones inside the workspace and settleMs on their layouts. Drag the outer seam. The inner workspace publishes false while its own seam is idle, so the nested layouts ease toward each new size and visibly trail the outer drag.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: line
- cause: resize context replaces the ancestor signal
- confidence: sure

## Pre-existing store focus is never presented on provider mount
- where: src/react/focus/FocusProvider.tsx:143 (FocusProvider)
- scenario: Mount the keyboard binding around a store with a pane already focused, as makeStore does in SuccessorPolicy.stories.tsx or as a restored snapshot can do. The subscription seeds lastFocused with that ID but never presents it, and unrelated notifications are ignored while the caret is outside. The model is focused while browser focus stays outside until another explicit focus action.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus synchronization starts after the initial selection
- confidence: sure

## An explicit focus move can be lost when its destination mounts on the same update
- where: src/react/focus/FocusProvider.tsx:148 (FocusProvider)
- scenario: While a host button outside the layout has focus, have its handler show a hidden pane and focus it in the store. The store subscriber can run before React installs the pane wrapper. The first presentation cannot find it, and the second presentation is skipped because the layout never owned the caret. The model moves focus but the browser stays on the host button.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: post-commit presentation tied only to prior caret ownership
- confidence: sure

## Moving model focus from a nested pane to its ancestor leaves the caret in the old pane
- where: src/react/focus/domFocusAdapter.ts:28 (createDomFocusAdapter.present)
- scenario: Focus a child Panel, then call store.focusNode on the recursive Panel that contains it. The old child wrapper is a DOM descendant of the new wrapper, so present returns and the caret remains on the child. Arrow keys on that child wrapper then resolve from the ancestor's model ID.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: line
- cause: descendant containment treated as ownership by the nearest pane
- confidence: sure

## Clicking an unfocusable nested node fails to focus its enclosing pane
- where: src/react/focus/FocusProvider.tsx:85 (FocusProvider.onFocusIn)
- scenario: Put a button inside a nested Zone within a recursive Panel. When the button takes focus, its nearest data-node wrapper is the unfocusable Zone. The handler returns without looking for the enclosing focusable Panel, so model focus stays elsewhere and F6 uses that unrelated pane as its starting point.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus lookup stops at the first node wrapper
- confidence: sure

## Scrolling a flow container leaves its published pane positions stale
- where: src/react/focus/useFlowGeometry.ts:55 (useFlowGeometry)
- scenario: Give a flow zone a fixed-height CSS scroller and scroll its contents without changing React state. The children move on screen but their sizes and the zone's own box do not change. Neither ResizeObserver nor the registry origin comparison triggers a measurement, so cross-container arrow navigation continues scoring the children's pre-scroll positions.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: flow geometry has no scroll invalidation
- confidence: sure

## Hiding a flow pane can leave its geometry in the registry after removal
- where: src/react/focus/useFlowGeometry.ts:37 (useFlowGeometry.measure)
- scenario: Hide a flow child while keeping it registered. Its wrapper leaves the DOM harvest but its ID is still in the parent's childKey. Measurement replaces the list of published IDs without deleting the missing child's rect. Later unregister the child or unmount the container. Cleanup no longer knows about that ID, so a long-lived GeometryProvider retains the rect and rectOf still returns it for the removed node.
- evidence: read
- severity: low
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: publication forgets vanished keys before deleting them
- confidence: sure

## Withholding the focused pane removes the layout's keyboard entry point
- where: src/react/focus/FocusProvider.tsx:180 (FocusProvider)
- scenario: Focus a pane in a stack and switch to another tab through store.setActiveChild. The old pane is withheld and its wrapper cannot receive focus, but the store still has its ID focused. The provider clears the entry ID and the visible pane gets tabIndex -1, so Tab from outside skips the pane layout even though a visible pane is available.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/Container.tsx, src/react/presets.tsx
- size: design
- cause: focus ID takes precedence without testing whether its wrapper is reachable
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

<!-- done: 14 findings, files read: 8 -->
