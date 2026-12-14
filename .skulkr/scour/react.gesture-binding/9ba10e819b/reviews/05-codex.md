## Desktop icon-layer drag handles steal pointer input from the first window
- where: src/react/affordance-hit.ts:75 (hitArea)
- scenario: Use desktopStrategy with a resizable strip as the icon layer and overlap the first normal window with a strip gutter → the gutter's rect has z 0 but its hit box gets z-index 1. The affordance layer is rendered after the windows, so the gutter wins over the z-1 window and drags the icon strip through the window body. The lower layer's handle should stay below the window.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: shared hit-box minimum overrides layer depth
- confidence: sure

## Workspace draws a live seam for an unregistered root
- where: src/react/Workspace.tsx:199 (Workspace)
- scenario: Unregister a store-owned root while its WorkspaceRoot shell remains mounted, such as while a host transitions the corresponding JSX out → registration in Workspace is tied to the shell, so it still supplies that root's measured box and the stale seam. The core treats a missing record as not hidden and emits a seam; dragging it with the default sizes target on the missing root makes setHints throw. The seam should stop being interactive when either root ceases to exist.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: measured shells stand in for live roots
- confidence: sure

## Workspace seam and reveal labels miss pane renames
- where: src/react/Workspace.tsx:131 (arrangementKey)
- scenario: Rename a root with store.setMeta while leaving its size and lifecycle alone → the Workspace subscription's snapshot stays equal, so the sibling AffordanceLayer keeps the old aria-label assembled from the root's title. A store-driven rename should update the handle's accessible name even when geometry stays fixed.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: handle naming has no subscription to title changes
- confidence: sure

## Reveal gestures bind release and Escape in the wrong window for iframe portals
- where: src/react/RevealHandle.tsx:155 (onPointerDown)
- scenario: Render the workspace or strip into a same-origin iframe with a React portal and drag a reveal handle past its threshold → the button gets pointermove through React and arms, but pointerup and Escape stay in the iframe while watchRelease and cancelOnEscape listen in the module's window. The handle stays active and refuses a second press. It should finish from events in the pressed button's document.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: function
- cause: global window used for a document-specific gesture
- confidence: sure

## Shown flow panes can remain outside resize observation
- where: src/react/focus/useFlowGeometry.ts:76 (useFlowGeometry)
- scenario: In a flow Container, hide a child before the observer binds and show it later without adding or removing any store children. The per-commit pass measures its new wrapper but childKey still contains the same IDs, so the observer never attaches to that element. If an image subsequently loads and grows the pane within a fixed-size flex container, sibling positions can move without any observed box resizing. Directional focus then uses the earlier positions until another measurement happens.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: resize observation follows store membership instead of mounted wrappers
- confidence: sure

## React pane handlers cannot veto F6 before focus navigation
- where: src/react/focus/FocusProvider.tsx:246 (FocusProvider)
- scenario: A React editor or input inside a pane binds F6 in its onKeyDown and calls preventDefault to own that key. The provider's native bubble listener runs inside the React root before React dispatches the editor's bubble handler, so e.defaultPrevented is still false and the provider moves focus anyway. A prevented key should leave focus with the editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native listener outruns delegated React handlers
- confidence: sure

## A navigation override can move model focus into a zoom-withheld root
- where: src/react/focus/FocusProvider.tsx:285 (FocusProvider)
- scenario: With two workspace roots, a navigationPolicy maps ArrowRight to a pane in the second root. Zoom the first root and press Right from one of its panes → the target is still lifecycle-visible, so the resolver accepts it and the provider updates model focus even though the target's wrapper is inside a display:none workspace root. DOM focus stays on the source and subsequent keys use the hidden pane as their starting point. Arrow navigation should stay within the visible layout under workspace zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard destination skips the workspace visibility check used for tab entry
- confidence: sure

## Enabling desktop resize can cover existing title-bar controls
- where: src/react/affordances.tsx:113 (AffordanceLayer)
- scenario: Show a desktop window with a close button, then enable resize in the container config. The new edge and corner handles sort after the existing button and share its z-index, so their padded hit boxes cover part of the button and turn presses there into resize gestures. When the same options are enabled at mount, desktop emits the button last and it wins the overlap. The hit priority should be the same for either configuration sequence.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: mount order determines priority between overlapping handle types
- confidence: sure

## Final reveal movement uses the threshold from pointerdown
- where: src/react/RevealHandle.tsx:159 (onPointerDown)
- scenario: Start dragging a workspace reveal handle, then have the host raise buryThreshold from 24 to 48 while the handle remains mounted. Move to 30px after the update so the current pointermove handler leaves it unarmed, then release at 31px. The release listener runs the step closure from pointerdown, arms under 24px and shows the root. The final delta should use the same current threshold as pointermove.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window release listener captures outdated movement logic
- confidence: sure

## Disarming one seam clears another seam’s armed pane marker
- where: src/react/affordances.tsx:165 (AffordanceLayer)
- scenario: In a workspace with two disjoint hide seams, grab one seam per finger and arm both. Back the first finger out of its threshold while holding the second in place → the first handle reports null to the shared callback, so the marker on the second victim disappears even though releasing the second gesture still hides it. The pane marker should reflect a gesture that is still armed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arm notifications share a slot without tracking which handle owns it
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
