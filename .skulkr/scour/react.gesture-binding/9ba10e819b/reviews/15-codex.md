## Zoom grows a content-box workspace by its padding and borders
- where: src/react/Workspace.tsx:274 (Workspace)
- scenario: A content-box workspace has 300 px of in-flow content and 10 px of padding above and below. Entering zoom saves the 320 px offsetHeight and applies it as a content-box minimum. The workspace becomes 340 px tall and shifts content below it. It should keep its pre-zoom height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: border-box measurement used as content-box minimum
- confidence: sure

## An invalid CSS minimum can make a workspace collapse on zoom
- where: src/react/Workspace.tsx:280 (Workspace)
- scenario: Give a workspace `style={{ minHeight: 'min-content' }}` and let its roots supply its height. Zoom takes the roots out of normal flow and assigns `max(320px, min-content)` as the minimum. CSS rejects that value, so the wrapper can collapse and the absolutely positioned zoomed root loses the room it was supposed to fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intrinsic sizing keywords interpolated into CSS math
- confidence: sure

## Starting a grid span resize can reorder the tile and move its handle
- where: src/react/affordance-hit.ts:29 (raiseOnPress)
- scenario: Use a three-column resizable grid with `raise: 'click'`, a two-column tile A and a one-column tile B in that order. Press A's right span handle. The grid affordance has one affected child, so raiseOnPress moves A after B. The grid moves A to columns 2–3 and moves its handle by a column during the press. Resizing should leave A in its original slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tiled resize exemption misses grid span handles
- confidence: sure

## A strip reveal can commit after its container is locked
- where: src/react/affordances.tsx:270 (AffordanceLayer)
- scenario: Arm a strip's reveal, then set `lock.arrange` before React removes the handle, for example in a pointerup callback registered earlier on window. The strip passes no permitsReveal callback. The mounted handle commits directly through commitReveal, which checks the pane's lifecycle only, so the pane opens despite the live lock. The gesture should be refused just as a normal affordance dispatch is.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: direct reveal commit bypasses the host's live arrange guard
- confidence: sure

## A sticky pane can remove the only keyboard reveal control
- where: src/react/affordances.tsx:242 (AffordanceLayer)
- scenario: In a scrolling horizontal strip with neighbor resizing and hide overshoot, hide the first pane immediately before a full-height sticky pane. The first pane's reveal occupies the leading edge of the sticky pane, so clipping reduces the reveal height to zero and the layer removes its button. The hidden pane can no longer be restored with Enter or Space. Ordinary seam controls retain their keyboard target when their pointer box is fully clipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fully clipped reveals discard the keyboard target
- confidence: sure

## React keyboard handlers cannot prevent the focus provider from taking F6
- where: src/react/focus/FocusProvider.tsx:337 (FocusProvider)
- scenario: A pane contains an editor with a React onKeyDown handler that calls preventDefault on F6 for its own toolbar navigation. The focus provider's native bubble listener runs inside the React root before React dispatches that handler. It sees defaultPrevented as false and changes the model focus, sending the caret away from the editor despite the editor consuming the key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native ancestor listener runs before delegated React cancellation
- confidence: sure

## Navigation starts from an old pane during focus publication dwell
- where: src/react/focus/FocusProvider.tsx:267 (onKeyDown)
- scenario: Configure focus publication with a dwell, focus A, then click B's wrapper in a three-pane row. The focusin path updates truth to B immediately. Press Right while B has DOM focus and the published selection is still A. Navigation starts at A and targets B again instead of moving from B to C. Shift+Right can likewise act on the old pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard commands use lagged model selection instead of the focused wrapper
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

<!-- done: 7 findings, files read: 8 -->
