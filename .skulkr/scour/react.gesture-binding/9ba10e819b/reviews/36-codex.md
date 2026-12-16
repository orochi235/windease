## A pager's controls clip resize handles belonging to another layout layer
- where: src/react/affordances.tsx:386 (AffordanceLayer)
- scenario: A desktop wraps an icon layout with a page bar, and a window's resize edge crosses that bar. The window paints above the icon layer, but the hit box is clipped against the icon pager's buttons anyway, leaving a visible window edge that cannot be grabbed. Clipping should respect the owning layer and paint order.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: page bar rectangles are collected across layers without retaining ownership or depth
- confidence: likely

## CSS-hidden panes can consume keyboard navigation
- where: src/react/focus/domFocusAdapter.ts:73 (isVisibleFocusTarget)
- scenario: Keep a model-visible pane mounted in a responsive ancestor that switches to display:none. The wrapper still has computed visibility:visible, so it can be picked as a tab entry or navigation destination. Its focus() does nothing and navigation can still select it in the store. The hidden wrapper should be excluded from both decisions.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: visibility predicate ignores display suppression
- confidence: sure

## Workspace seams treat viewport-fixed roots as clipped by intermediate scrollers
- where: src/react/Workspace.tsx:304 (measure)
- scenario: Place a fixed-position dock root beside the main root, inside an intermediate frame with overflow hidden and no fixed-position containing block. The dock remains visible outside that frame, but the frame's padding box clips or removes the seam that should resize it. The seam should follow the dock's viewport-fixed clipping behavior.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: function
- cause: the overflow clipping walk accounts for out-of-flow containing blocks only for absolute roots
- confidence: likely

## Shift-arrow can move a pane to a neighbor that arrow navigation skips
- where: src/react/focus/FocusProvider.tsx:416 (onKeyDown)
- scenario: Give a placed pane CSS visibility:hidden while keeping it visible in the store, with another visible pane farther in the same direction. Arrow skips the CSS-hidden pane through the DOM-filtered geometry, while Shift-arrow scores the unfiltered rect and can reorder against the hidden pane. Both keys should resolve the same neighbor before deciding whether it can be moved to.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: keyboard navigation and keyboard moves use different geometry for the same directional decision
- confidence: sure

## A hidden copy can mask a visible focus wrapper for the same node
- where: src/react/focus/domFocusAdapter.ts:79 (visibleFocusWrapper)
- scenario: Mount two renderers of a node in one focus scope, with the earlier copy inside a visibility:hidden subtree. The selector returns that copy first and visibility filtering discards it without examining the later copy. Store-driven focus and keyboard navigation should both use the visible copy.
- evidence: read
- severity: low
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: visibility is checked after the scope search has selected its first match
- confidence: sure

## Workspace keyboard reveal misses roots inside an open shadow tree
- where: src/react/RevealHandle.tsx:119 (revealAndFocus)
- scenario: Render a WorkspaceRoot through a portal into an open shadow root inside the workspace, with no FocusProvider. Activate its light-DOM reveal button with Enter. The store shows the root and removes the button, but the fallback query cannot find the root across the shadow boundary, so the keyboard caret is lost. It should transfer to the revealed root as it does in light DOM.
- evidence: read
- severity: low
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: the workspace fallback uses a light-DOM-only selector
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

<!-- done: 6 findings, files read: 9 -->
