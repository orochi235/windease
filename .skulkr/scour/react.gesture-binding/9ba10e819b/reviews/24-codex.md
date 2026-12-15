## Removing a custom active handle can leave resize mode stuck
- where: src/react/affordances.tsx:178 (AffordanceLayer)
- scenario: A custom seam reports onActive(true), then its workspace switches affordances off during the drag. A renderer using only pointer event handlers loses its release target. The layer removes the handle and prunes armed victims, but retains the active ID, leaving the workspace in resize mode and suspending settle animations.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: active IDs outlive rendered handles
- confidence: sure

## Model focus cannot reach a pane rendered in an open shadow root
- where: src/react/focus/domFocusAdapter.ts:17 (focusWrapper)
- scenario: Render a pane into a shadow root attached to a host inside the provider, using a React portal. Focusing its input updates the model through the composed focus event and composed-tree lookup. After moving focus to another pane, calling store.focusNode for the shadow pane cannot restore the caret because querySelectorAll does not enter that shadow root.
- evidence: read
- severity: low
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: forward lookup uses light DOM while reverse lookup follows composed tree
- confidence: sure

## Keyboard reveal can focus a child that the reopened layout does not render
- where: src/react/RevealHandle.tsx:38 (focusRevealed)
- scenario: Hide a root using a workspace seam, with a shelf layout inside. Its first focusable child has no natural or preferred size and is unplaced, while its second child has a preferred size and renders. Press Enter on the reveal handle. Shelf has no shownChildren hook, so the traversal focuses the first child by lifecycle alone. The reveal button disappears and the adapter has no wrapper for the new model focus, even though the reopened root has a visible child.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx, src/react/focus/FocusProvider.tsx
- size: design
- cause: keyboard focus chosen before checking rendered placements
- confidence: sure

## A reflected inner clipping frame measures its left and right insets on the wrong sides
- where: src/react/Workspace.tsx:194 (measure)
- scenario: Place a workspace root inside a nested overflow-hidden frame with transform: scaleX(-1) and a 20px left border but no right border. In workspace coordinates the frame's border is on the right. The measurement uses the outer rect's left edge plus clientLeft as the clip start, so it clips 20px off the wrong side. The seam can end up offset from the root edge the user sees.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: function
- cause: clipping insets use unsigned scale after reflection
- confidence: sure

## A zoomed root is sized to the workspace even inside a positioned intermediary
- where: src/react/Workspace.tsx:115 (measureZoomFrame)
- scenario: Put a root in a 300px-wide position: relative intermediary inside an 800px workspace, then zoom it. The README says the zoomed root fills its nearest positioned ancestor. The adapter converts the workspace's 800px padding box into the intermediary's coordinates and assigns that width, so the root overflows the intermediary or gets clipped when it has overflow hidden.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, README.md
- size: function
- cause: documented zoom bounds differ from measured bounds
- confidence: sure

## Desktop corner padding extends farther inward than the adjacent edge padding
- where: src/react/affordance-hit.ts:76 (hitArea)
- scenario: Enable desktop title dragging and corner resizing with the default 4px hit padding. A northwest corner gets 4px of extra hit area in both directions on both axes, while the north and west edges expand outward only. A press several pixels inside the title area beyond the painted corner starts a diagonal resize because resize handles sort above the title drag band.
- evidence: read
- severity: low
- fix: src/react/affordance-hit.ts
- size: function
- cause: one-dimensional outward edge parsing omits corner directions
- confidence: sure

## Clicking outside after a focused wrapper disappears can leave caret restoration armed
- where: src/react/focus/FocusProvider.tsx:127 (FocusProvider)
- scenario: Start a drag with focus in a pane whose wrapper is removed for the drag preview, on a browser that does not fire focusout on removal. While focus is on body, click a nonfocusable element outside the layout. There is no pane focusout to consume the outside-press flag. On a subsequent store update with unchanged focus, the provider still treats the caret as its own and can pull it back into the restored pane.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: outside pointer intent only clears ownership during focusout
- confidence: likely

## A zero-depth click handle loses its hit priority over a zero-depth resize handle
- where: src/react/affordances.tsx:368 (ClickAffordance)
- scenario: A custom layout strategy draws a click control at the end of a resize seam, with both rects at z: 0. The layer places the click button later because it gives click higher hit priority, but the button sets CSS z-index 0 while hitArea gives the resize box z-index 1. A pointer anywhere in their overlap grabs the seam even though keyboard activation can still click the button.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/affordance-hit.ts
- size: line
- cause: click and resize handles use different default CSS depths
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

<!-- done: 8 findings, files read: 8 -->
