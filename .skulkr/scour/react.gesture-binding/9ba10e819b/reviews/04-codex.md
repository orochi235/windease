## Reveal travel includes moves from other pointers
- where: src/react/RevealHandle.tsx:168 (onPointerMove)
- scenario: Press at x=100 on a right-opening reveal handle whose hit box spans x=94 through x=102. Drag the mouse to x=120 and pause, still below the default 24-pixel threshold. A pen hovering over the hit box at x=95 resets clamped travel and replaces the last coordinate. Releasing the mouse at x=120 then adds 25 pixels and opens the pane even though the mouse traveled only 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfiltered pointer moves
- confidence: sure

## Right-button drags can reveal hidden panes
- where: src/react/RevealHandle.tsx:129 (onPointerDown)
- scenario: Right-press the handle, drag past the opening threshold, and release. The secondary button starts and commits a reveal just like the primary button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing button guard
- confidence: sure

## Escape leaves the reveal handle holding pointer capture
- where: src/react/RevealHandle.tsx:175 (RevealHandle)
- scenario: Press and drag a reveal handle, hit Escape with the mouse button still down, and move over another element. The release listener and gesture state are cleared, but subsequent pointer events still target the handle until physical release. Cancellation should relinquish capture immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Escape bypasses pointer teardown
- confidence: sure

## Affordance ordering retains every historical handle ID
- where: src/react/affordances.tsx:110 (AffordanceLayer)
- scenario: Keep a desktop container mounted while opening and closing windows with fresh IDs. Every emitted title-band and control ID stays in the map after its window closes, so memory grows with the number of windows ever opened. Removed handles have no mounted DOM slot to preserve. The map even grows while affordance rendering is disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-seen map never pruned
- confidence: sure

## Workspace omits the server snapshot required for server rendering
- where: src/react/Workspace.tsx:159 (Workspace)
- scenario: Render a Workspace inside its Provider with React's server renderer. The external store hook throws for a missing getServerSnapshot before the workspace can emit markup or defer its measurements to the client.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted server snapshot callback
- confidence: sure

## Workspace seams stay at old positions after CSS-only root movement
- where: src/react/Workspace.tsx:194 (Workspace)
- scenario: Change a workspace's fixed-size roots from left-aligned to centered through an ancestor class or a media rule while the wrapper and roots keep their sizes. No workspace commit or ResizeObserver size change occurs, so the seams remain where the roots used to be and hit-test there.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: position changes lack an invalidation path
- confidence: sure

## The first explicit focus change can miss a pane mounted by the same update
- where: src/react/focus/FocusProvider.tsx:143 (FocusProvider)
- scenario: With focus on an external button, register and show a new pane and call focusNode for it in the same task. The store subscriber attempts to focus its wrapper before React mounts it. Because caretOurs is false, there is no post-commit retry, so model focus moves and DOM focus stays on the external button.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit focus changes lack a post-commit retry
- confidence: sure

## FocusProvider handles F6 already consumed by a child widget
- where: src/react/focus/FocusProvider.tsx:194 (onKeyDown)
- scenario: An editor in a focused pane uses a native keydown handler to handle F6 and calls preventDefault. The provider's bubbling handler still cycles to the next pane, pulling focus out after the editor has acted. A canceled key event should leave the editor in control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ignored defaultPrevented flag
- confidence: sure

## Focus navigation can leave a provider's subtree while DOM focus stays behind
- where: src/react/focus/FocusProvider.tsx:232 (onKeyDown)
- scenario: Render two roots with a shared store and GeometryProvider, with only the first root wrapped in FocusProvider. Press F6 in the first root. The resolver can select a pane in the second root, but the adapter cannot reach its wrapper. DOM focus stays on the old pane while subsequent keys use the new pane as their starting point.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: navigation candidates are store-wide while presentation is subtree-scoped
- confidence: sure

## Focus binding uses the embedding realm for panes rendered into an iframe
- where: src/react/focus/domFocusAdapter.ts:27 (present)
- scenario: Portal a complete windease layout into a same-origin iframe from the host application. The queried pane is an iframe HTMLElement and fails the embedding window's instanceof check, so model focus changes never focus it. The provider's wrapper key check has the same realm dependency.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: global DOM constructor and document
- confidence: sure

## Flow focus rectangles stay at pre-scroll positions
- where: src/react/focus/useFlowGeometry.ts:51 (useFlowGeometry)
- scenario: Scroll an overflow container whose children are positioned by CSS flow. The child's viewport rect moves relative to the container, but neither resize observation nor the registry's origin check reports the scroll. Arrow navigation comparing a scrolled pane to panes outside that container uses its old location until another measurement happens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no scroll invalidation for measured children
- confidence: sure

## A plain flow root reports its panes as if the root were at the document origin
- where: src/react/focus/useFlowGeometry.ts:33 (measure)
- scenario: Place a JSX Zone with hints={{ render: 'flow' }} next to a strategy-backed root in one geometry provider. The plain preset calls useFlowGeometry without any publisher for its own root rect. Children in that Zone are reported relative to zero, while the strategy-backed root's children use document coordinates. Arrow navigation can choose a different pane from the one seen on screen.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: function
- cause: missing root origin falls back to zero
- confidence: sure

## Flow geometry cleanup forgets IDs that disappeared during measurement
- where: src/react/focus/useFlowGeometry.ts:37 (measure)
- scenario: Hide a child Panel in a plain flow Zone. Its preset removes the data-node attribute while the Panel stays registered. A measurement clears the list of published IDs and stops seeing the hidden Panel, but leaves its old rect in the registry. Removing the Zone later cannot clear that rect, so repeated hidden panels with fresh IDs can leave abandoned geometry in a long-lived provider.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement replaces ownership list without retiring old entries
- confidence: sure

## A stale reveal handle can throw after the pane has already been shown
- where: src/react/RevealHandle.tsx:58 (RevealHandle)
- scenario: Enable lifecycle publication throttling, reveal a hidden pane, then press Enter again while the old handle is still rendered. The first commit changes truth to visible, and the second calls showNode on that already-visible node, which throws illegal-transition. Both pointer and keyboard commits should check current eligibility.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: reveal commits against potentially stale layout
- confidence: sure

## Inline root sizing overrides workspace zoom dimensions
- where: src/react/Workspace.tsx:281 (WorkspaceRoot)
- scenario: Give a WorkspaceRoot style={{ width: 320 }} and zoom it in a wider workspace. The inline width survives the state change and wins over the zoom stylesheet's width:auto, so the zoomed root stays 320 pixels wide instead of filling the workspace. Inline height and max dimensions can break zoom the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host inline sizing survives zoom
- confidence: sure

## Floating handle stacking stays in creation order after windows raise
- where: src/react/affordances.tsx:110 (AffordanceLayer)
- scenario: Overlap two normal-layer floating windows and raise the older window by clicking an exposed part of it. Both windows keep the same z and the window boxes reorder, but their affordances keep their original DOM order. At an overlap of their drag bands the newer window's handle still takes the press and drags the wrong window.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/react/affordance-hit.ts
- size: design
- cause: stable DOM order also breaks equal-depth ties
- confidence: sure

## Keyboard cycling selects panes withheld by workspace zoom
- where: src/react/Workspace.tsx:279 (WorkspaceRoot)
- scenario: Put fixed-viewport Containers for two workspace roots inside one FocusProvider and GeometryProvider. Zoom the first root and press F6 in it. The second root is hidden by CSS and stays mounted with its explicit viewport and nonzero published child placements. Navigation can assign model focus to a pane the DOM cannot focus, leaving the active pane and roving tab stop out of sync.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: CSS withholding is absent from focus eligibility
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
<!-- done: 17 findings, files read: 8 -->
