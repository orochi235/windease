## Keyboard reveal can leave DOM focus on the body
- where: src/react/RevealHandle.tsx:42 (focusRevealed)
- scenario: Activate a workspace reveal with the keyboard for a hidden focusable pane whose wrapper stays mounted under `display: none`. After `show()`, truth is already visible, so the wrapper lookup succeeds before React removes `display: none`. The function treats that as successful focus and skips its retry. If the focus adapter's immediate and post-commit attempts both precede the unhide (for example with delayed publication), the reveal button disappears without focus reaching the pane.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/domFocusAdapter.ts
- size: function
- cause: wrapper existence treated as successful focus
- confidence: likely

## Replacing an armed custom workspace seam can leave its old victim marked
- where: src/react/affordances.tsx:217 (AffordanceLayer)
- scenario: A function-form workspace resize handle calls `onArm(victim)` while held. The host changes the seam's `sizes` from `before` to `after`. The custom fragment remounts because the sized child changed, and the active entry is removed by identity, but the armed entry survives because the endpoints still generate the same ID. The old root keeps its bury marker after the gesture has gone.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: armed and active gestures use different identity keys
- confidence: sure

## Scrolling the workspace itself shrinks the starting size of a seam drag
- where: src/react/Workspace.tsx:247 (measure)
- scenario: A 240px fixed sidebar sits next to a wide main root inside a Workspace with `overflow-x: auto`. Scroll the workspace itself 80px to the right, with the seam still on screen. Measurement intersects the sidebar with the workspace's visible content box, so the seam uses 160px as its starting width. An 8px drag can write 168px onto the sidebar instead of growing its full 240px width to 248px.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: viewport clip reused as pane extent
- confidence: sure

## A seam disappears between two adjacent roots with separate overflow wrappers
- where: src/react/Workspace.tsx:307 (affordanceClip)
- scenario: Put two side-by-side WorkspaceRoot boxes flush against one another, each inside its own `overflow: hidden` wrapper with the same bounds as its root. Both roots are fully visible and the seam spans their common edge. The two clips meet at that edge with zero intersection width, so Workspace drops the separator entirely. The seam should remain usable at the visible boundary.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: intersecting the endpoints' clips across the seam axis
- confidence: sure

## The first F6 navigation skips the store's navigation policy
- where: src/react/focus/FocusProvider.tsx:391 (onKeyDown)
- scenario: A pane layout starts with no model focus. From a button in the focus scope outside its pane wrappers, press F6 with a navigationPolicy that returns null for cycling. The handler selects and focuses the first pane anyway. The identical policy refuses F6 once a pane has model focus.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/focus/resolve.ts
- size: design
- cause: initial cycling bypasses policy resolution
- confidence: sure

## Focus lookup skips panes assigned to slots within the focus scope
- where: src/react/focus/domFocusAdapter.ts:26 (findInFocusScope)
- scenario: A FocusProvider inside an open shadow root renders a slot whose assigned light-DOM element carries a pane's `data-node` and `tabIndex`. Focus on the pane is accepted through the slot by `focusOwner`, which walks composed parents. After the host focuses a different element, selecting that pane in the store cannot put the caret back: the reverse lookup searches DOM descendants and shadow roots, neither of which includes the slot's assigned elements.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: lookup traversal omits assigned slot elements
- confidence: sure

## A lower page switcher can disable a desktop window's resize hit area
- where: src/react/affordances.tsx:329 (AffordanceLayer)
- scenario: Use a page strategy for a desktop's inner icon layout and place a resizable desktop window over the page bar. The desktop puts windows above its inner affordances. A north resize edge wholly within one of the page buttons' rectangles is still clipped to zero height by that button, leaving the visible front window edge without its pointer target. Clipping should only account for a bar painted above the resize handle.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: page hit clipping ignores stacking depth
- confidence: sure

## Flow geometry stays at its old position when an ancestor scrolls
- where: src/react/focus/useFlowGeometry.ts:85 (useFlowGeometry)
- scenario: Put a flow root beside another root, with the flow root inside an independently scrollable host. Scroll the host without resizing its contents. The flow observer listens only on the flow shell and its descendants, so it keeps publishing the old document coordinates until another refresh. A host reading the geometry source to call `resolveMove` from a menu can consequently choose a pane from the wrong row. The built-in key handler refreshes before resolving, while direct geometry consumers read the stale position.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: flow measurement misses ancestor scroll events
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
