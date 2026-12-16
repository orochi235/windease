## A custom workspace renderer can leave the old pane marked for bury after a seam changes
- where: src/react/affordances.tsx:224 (AffordanceLayer)
- scenario: A custom workspace seam calls onArm with the pane it would hide. The host then changes the seam's sizes side while keeping the same endpoints and axis. Workspace gives the replacement a new gesture identity, so React unmounts the old renderer and the layer clears its active entry. The armed entry is keyed only by affordance ID and survives, leaving the old pane marked data-bury-armed without a gesture.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: arm cleanup uses a different identity from the rendered gesture
- confidence: sure

## A late callback from a removed custom handle can arm or reactivate the workspace
- where: src/react/affordances.tsx:355 (AffordanceLayer)
- scenario: A custom renderer saves onActive or onArm for use by an asynchronous gesture callback. The host removes the seam, then that callback reports true or a victim. The layer accepts reports for an unmounted handle. With no subsequent change to the affordance list, the workspace can stay marked dragging or bury-armed.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: custom gesture callbacks have no mounted ownership check
- confidence: likely

## Keyboard reveal loses its focus handoff if lifecycle publication takes more than ten frames
- where: src/react/RevealHandle.tsx:78 (revealAndFocus)
- scenario: Put a focusable panel in a strip and configure the documented store lifecycle throttle with a 300 ms dwell. Press Enter on its reveal handle. Truth says the panel is visible immediately, but the published hidden panel still has no data-node wrapper. The retry expires in about 150 ms at 60 Hz, before publication mounts a focus target. The pane opens and its reveal button disappears, leaving focus on the body instead of the revealed pane.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: frame deadline is independent of store publication
- confidence: sure

## A focusable descendant prevents DOM focus recovery when revealing a workspace without a FocusProvider
- where: src/react/RevealHandle.tsx:42 (focusRevealed)
- scenario: Render a workspace without FocusProvider and hide a root containing a focusable panel. Activate its reveal button with Enter. The search immediately returns success after setting model focus on that panel, bypassing the workspace root fallback. No focus adapter moves the DOM caret, so when the button disappears focus falls to the body. The otherwise identical root without a focusable child receives fallback DOM focus.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: model focus alone is accepted as a completed DOM handoff
- confidence: sure

## A retained custom workspace dispatch can resize the replacement side of a seam
- where: src/react/Workspace.tsx:511 (Workspace)
- scenario: A custom handle queues a drag delta for the next animation frame. Before that frame the host changes the seam from sizes before to sizes after, keeping the endpoints. The gesture identity changes and the handle remounts, but the old callback dispatches by the same seam ID into latest.current. The queued delta writes to the opposite root even though the original gesture is gone.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: dispatch uses the current seam ID without checking gesture identity
- confidence: sure

## Workspace seam clipping can hide a handle beside a visible absolutely positioned root
- where: src/react/Workspace.tsx:255 (measure)
- scenario: Arrange a WorkspaceRoot absolutely relative to the workspace through a static wrapper with overflow hidden. Place the root and the neighboring root outside that wrapper's small box while keeping both inside the workspace. CSS lets the absolute root escape the intermediate overflow because its containing block is outside it. The workspace intersects the seam clip with that overflow wrapper anyway, so the visible roots have no resize handle between them.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: overflow clipping ignores the root's containing block
- confidence: sure

## Model focus stays on the previous pane when DOM focus moves between panes in one shadow root
- where: src/react/focus/FocusProvider.tsx:112 (FocusProvider)
- scenario: Render two focusable pane wrappers through a portal into the same open shadow root under the FocusProvider element. Focus the first from outside the shadow tree, then click or programmatically focus the second. At the provider both the new focus target and related target retarget to the same shadow host, so the focusin event stays inside the shadow root. The store keeps the first pane selected and the second pane's Shift+Arrow is refused because it disagrees with store focus.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: design
- cause: DOM-to-model focus events are observed only outside the shadow boundary
- confidence: sure

## Flow geometry loses the slot inset behind a shadow boundary
- where: src/react/focus/useFlowGeometry.ts:55 (useFlowGeometry)
- scenario: Use a flow container rendered through an open shadow portal inside its parent's placed slot, as in the existing placed geometry shadow-portal setup. Give the flow shell a 20 px inset inside the slot. The parent origin represents the slot, but closest and parentElement cannot find the outer slot through the shadow root. Subtracting the shell's own origin in the fallback cancels the 20 px inset, publishing the children 20 px early and potentially changing the nearest arrow target.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: slot lookup follows only light DOM ancestors
- confidence: sure

## A tiled resize handle can intercept clicks through the first floating pane
- where: src/react/affordance-hit.ts:113 (hitArea)
- scenario: Use floatingStrategy(stripStrategy) with two tiled panes and one floating pane. Position the floating pane over the tiled seam so it covers part of the seam below its own drag band. The first floating pane is rendered at depth 1, and the tiled seam's depth 0 is promoted to CSS z-index 1. The handle is later in the DOM than the floating pane, so the tiled seam receives pointer input intended for the foreground pane.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: the default handle layer collides with the first floating pane's depth
- confidence: sure

## A CSS-hidden pane can take model focus and remove the layout's tab stop
- where: src/react/focus/FocusProvider.tsx:48 (visibleFocusWrapper)
- scenario: Set visibility hidden on a flow Panel to reserve its slot while keeping it temporarily out of use. It still has a nonzero DOM rectangle and a data-node wrapper. Arrow or F6 navigation can choose it. The focus adapter's DOM focus call fails on the hidden wrapper, but model focus moves and the hidden wrapper gets the layout's lone tab stop instead of an available pane.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: wrapper availability checks workspace markers but ignores CSS visibility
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

<!-- done: 9 findings, files read: 9 -->
