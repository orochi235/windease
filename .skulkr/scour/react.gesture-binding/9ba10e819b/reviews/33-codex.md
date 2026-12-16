## Overflow clipping suppresses the seam beside a fixed workspace root
- where: src/react/Workspace.tsx:304 (measure)
- scenario: Put a viewport-fixed root in a narrow overflow:hidden frame, with the root's visible edge next to a second root inside the workspace bounds. The fixed root can paint outside that frame, but the adapter treats every intermediate overflow frame as clipping it and removes the seam where the two roots visibly meet.
- evidence: read
- severity: low
- fix:
- size: function
- cause: containing-block escape only handled for absolute positioning
- confidence: likely

## A CSS-hidden pane can consume the only Tab entry into a focus scope
- where: src/react/focus/domFocusAdapter.ts:73 (isVisibleFocusTarget)
- scenario: In a placed container, keep a pane mounted and hide its chrome with display: none on the wrapper or an ancestor, while its strategy placement still has a positive size. The DOM visibility helper still accepts it, so FocusProvider can allocate the roving Tab entry to that pane and keyboard navigation can select it. The browser refuses to focus it, leaving the visible panes without the expected entry or navigation target.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: visibility check misses display suppression
- confidence: sure

## Shift-arrow can move a pane toward a target that plain arrow skips
- where: src/react/focus/FocusProvider.tsx:416 (FocusProvider)
- scenario: Keep a strategy-placed pane mounted with CSS visibility:hidden next to a focused pane, with another visible pane farther in the same direction. Plain Arrow filters the hidden pane out of geometry. Shift+Arrow passes the original geometry to resolveMove, so it can reorder toward the hidden sibling or enter its container instead of using the same target as plain Arrow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM visibility filter omitted from keyboard move resolution
- confidence: sure

## A stale desktop affordance raises a window in its new parent
- where: src/react/affordance-hit.ts:27 (raiseOnPress)
- scenario: Move a desktop window to another click-raise desktop while React is still presenting the old layout, then activate its old title-band or minimize affordance. This is reachable while store publication is throttled. The helper takes the child's parent from truth and raises it in the destination desktop, even though the press was on the source desktop and the old layout's dispatch may reject it.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx, src/react/AffordanceHandle.tsx
- size: function
- cause: raise uses current membership without validating the affordance owner
- confidence: sure

## Shadow-local visibility changes leave the roving Tab stop on a hidden pane
- where: src/react/focus/FocusProvider.tsx:364 (FocusProvider)
- scenario: Render two placed panes inside an observed open shadow root. Toggle a class on an intermediate shadow-local chrome wrapper to apply visibility:hidden to the selected pane. The DOM mutation does not reach the observer on the light-DOM focus root, and visibility leaves sizes and strategy rects unchanged. The hidden pane keeps the sole pane Tab stop until a separate store or geometry change recomputes the entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadow scopes receive focus listeners without visibility mutation observation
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

<!-- done: 5 findings, files read: 9 -->
