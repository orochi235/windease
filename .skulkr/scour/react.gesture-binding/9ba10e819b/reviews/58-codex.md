## Revealing a pane with no eligible focus target can leave document listeners installed
- where: src/react/RevealHandle.tsx:212 (revealAndFocus)
- scenario: Activate a reveal handle with Enter for a pane whose only focus-capable descendant is on an inactive stack tab. The target search skips that descendant, but the fallback test counts every lifecycle-visible descendant and keeps the document listeners, mutation observer and store subscription alive indefinitely while the pane stays open and focus stays put.
- evidence: read
- severity: low
- size: function
- cause: retry exit ignores strategy visibility
- confidence: sure

## Workspace zoom overshoots its padding box through a rotated containing block
- where: src/react/Workspace.tsx:191 (measureZoomFrame)
- scenario: Place a WorkspaceRoot inside an intermediate frame with a CSS rotation, then select it with the Workspace zoom prop. The workspace corners convert to a rotated quadrilateral in the frame. Its bounding rectangle is applied as the root's box, and the frame rotates that rectangle back onto the screen. The resulting root extends past the workspace bounds even when every ancestor allows visible overflow.
- evidence: read
- severity: low
- size: design
- cause: axis-aligned bounding box substituted for converted corners
- confidence: sure

## A workspace seam can intercept clicks through a cutout in its ancestor
- where: src/react/Workspace.tsx:317 (measure)
- scenario: Put a workspace root inside an ancestor clipped to a circle or a concave polygon. Run the seam near an edge where the clip's bounding box includes a region outside the painted shape. The seam is rendered under the workspace, outside the clip ancestor, and its hit box still catches the pointer in that region.
- evidence: read
- severity: low
- fix: src/react/workspace-clip-path.ts
- size: design
- cause: nonrectangular clip reduced to an enclosing rectangle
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
<!-- done: 3 findings, files read: 9 -->
