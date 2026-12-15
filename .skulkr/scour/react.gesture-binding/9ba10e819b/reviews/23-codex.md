## Removing a custom affordance can leave the workspace stuck in resize mode
- where: src/react/affordances.tsx:178 (AffordanceLayer)
- scenario: A custom workspace seam reports onActive(true) and the host then turns affordances off or removes the seam while the pointer is held. The renderer disappears, but the layer still keeps its ID in activeIds. The workspace retains data-workspace-dragging and continues to suppress descendant settle animations. The layer already clears stale armed victims on these transitions and should also release stale active handles.
- evidence: read
- severity: medium
- size: function
- cause: active handle bookkeeping has no removal or renderer-switch cleanup
- confidence: sure

## Nested renderer focus can enter a shadow pane but cannot be restored there
- where: src/react/focus/domFocusAdapter.ts:14 (focusWrapper)
- scenario: Render a pane through a React portal into an open shadow root whose host is inside FocusProvider. A click inside the pane sets store focus through composedPath and focusOwner. Later store.focusNode or keyboard navigation back to the pane cannot put the caret there, because the reverse lookup only searches the light DOM and never finds that wrapper. The same lookup also excludes it from the provider's fallback tab stop.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: composed-tree ownership paired with light-DOM-only lookup
- confidence: sure

## A workspace zoom can make F6 stop on a withheld candidate
- where: src/react/focus/FocusProvider.tsx:351 (FocusProvider)
- scenario: With three panes ordered A, B, C, zoom the workspace root containing A and C while the separate root containing B is withheld. With a geometry source still holding B's last rect (for example between the DOM commit and the resize observer), F6 from A resolves B then rejects it, so repeated presses never get to C. The no-selection branch filters before picking; navigation with a selection should also exclude withheld panes before resolving.
- evidence: read
- severity: medium
- size: function
- cause: workspace visibility is checked after resolving the destination
- confidence: sure

## Clicking a pane during its hide dwell can put model focus back on the hidden node
- where: src/react/focus/FocusProvider.tsx:97 (focusFrom)
- scenario: Configure lifecycle dwell, hide a focusable panel, and click an input inside it while the published panel is still rendered. The focusin bridge checks only the truth node's focus capability. Store.focusNode accepts the hidden node, so the pane regains model focus and keeps it after its DOM disappears. The bridge should ignore focus entering a pane whose live lifecycle or ancestor already hides it.
- evidence: read
- severity: medium
- size: function
- cause: capability check used as a live focus eligibility check
- confidence: sure

## Keyboard reveal can lose the caret when the revealed layout needs its viewport
- where: src/react/RevealHandle.tsx:86 (revealWithKeyboard)
- scenario: Hide a workspace root running a grid with overflowMode 'unplaced' and a fixed positive cell size. Let its ResizeObserver report the hidden 0-by-0 viewport, then activate the reveal button from the keyboard. The store shows the root immediately, but focusRevealed queries shownChildren against the zero viewport and finds no eligible child. After measurement makes the grid usable, there is no second attempt and the removed reveal button leaves focus on the document.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: focus handoff runs before the revealed subtree is laid out
- confidence: sure

## A flow preset can publish its descendants at the wrong origin inside a placed slot
- where: src/react/focus/useFlowGeometry.ts:51 (measure)
- scenario: Put a flow Zone inside a strategy-placed preset slot, give its own shell a top margin, and let the parent reposition the slot with a settle transition. The DOM node carrying data-node is usually the shell itself. The code falls back to its own measured origin, then substitutes the parent's slot origin, canceling the shell's margin. Sibling containers therefore score arrows against shifted descendant rects. The correction needs the outer data-placement-box geometry so it preserves the measured inset within the slot.
- evidence: read
- severity: medium
- size: function
- cause: shell origin is used as the parent placement-box origin
- confidence: sure

## Workspace zoom breaks the documented bounds for a root inside a positioned frame
- where: src/react/Workspace.tsx:115 (measureZoomFrame)
- scenario: Put a WorkspaceRoot inside a position: relative host frame that is narrower than the workspace, then zoom that root. The README promises the zoomed root fills its nearest positioned ancestor. The adapter measures the full workspace and converts that box to the frame's coordinates, so the root extends beyond the frame.
- evidence: read
- severity: medium
- size: function
- cause: zoom dimensions come from the workspace regardless of the root's containing block
- confidence: sure

## A reflected workspace frame clips its roots against the wrong padding edge
- where: src/react/Workspace.tsx:189 (contentOf)
- scenario: Wrap a workspace root in an overflow-hidden frame with scaleX(-1) and padding on only one side. The rect mapper normalizes the frame into workspace coordinates, but contentOf then applies the physical left border and padding at the workspace's left edge using a positive scale. Reflection puts those insets on the right. The seam can be drawn under the clipped area, or its bounds can exclude visible room.
- evidence: read
- severity: low
- size: function
- cause: clipping frame geometry discards axis orientation
- confidence: sure

## Pressing a wrapped strip gutter can reorder the panes before the drag starts
- where: src/react/affordance-hit.ts:31 (raiseOnPress)
- scenario: Use pageStrategy(stripStrategy) with a resizable default-mode strip, at least three visible panes on the same page, and raise: 'click' on the container. A gutter in that strip has bounds and a single affected pane. The outer strategy ID is the pager's, so the tiled-seam guard misses it. Pointerdown raises that pane to the end and moves or removes the seam before any resize motion. The same strip without the pager skips the raise.
- evidence: read
- severity: medium
- size: function
- cause: tiled-seam recognition depends on the outer strategy ID
- confidence: sure

## Resize hit padding can intercept clicks on the adjacent page bar
- where: src/react/affordances.tsx:367 (ClickAffordance)
- scenario: Put a resizable desktop window flush against the bottom edge of a pageStrategy body with a bottom page bar. The south resize edge's visual rect stops at the bar, so the page layout gives the switcher no extra depth for that edge. The React layer pads the edge outward into the bar, but the click button draws at its unadjusted rect.z. The first pixels of the button start a window resize instead of switching pages.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts, src/layout/page.ts
- size: function
- cause: visual overlap determines click depth while expanded bounds determine pointer hits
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
