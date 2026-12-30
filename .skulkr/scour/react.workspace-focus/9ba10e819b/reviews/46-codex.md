## A bound workspace reveal can focus a root from another workspace
- where: src/react/reveal-focus.ts:190 (revealAndFocus)
- scenario: Put two Workspaces under one FocusProvider, with a nested store Provider around the first workspace and both stores using the same root ID. When the second workspace reveals that root by keyboard, the provisional search can match the first workspace's visible wrapper and move DOM focus there. The reveal should take provisional focus in the workspace that owns the handle.
- evidence: read
- severity: medium
- size: function
- cause: bound provisional search omits workspace ownership
- confidence: sure

## A keyboard reveal misses a pane that becomes focusable through image layout
- where: src/react/reveal-focus.ts:235 (revealAndFocus)
- scenario: Reveal a root under a FocusProvider. Its focusable child uses flow layout and initially has a zero-height wrapper because its only content is a slow image without dimensions. The bound wrapper lookup rejects the zero-height box. When the image loads within the handoff deadline, its natural height makes the wrapper eligible without a DOM mutation. The handoff ignores the image load and leaves the caret on the provisional root.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: retries observe mutations and stylesheet loads but miss geometry-only eligibility changes
- confidence: likely

## A rotated workspace root writes seam resizing to the wrong CSS axis
- where: src/react/workspace-measure.ts:286 (measure)
- scenario: Place a WorkspaceRoot with `transform: rotate(90deg)` next to another root and drag an x-axis seam. The rotated root's measured width depends on its CSS height, but the reported scale describes the current bounding width divided by CSS width. The resize writes CSS width and changes the visible height instead of the visible width.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: transformed bounding extents are treated as independent per-axis scales
- confidence: sure

## A non-replaced inline wrapper can falsely clip a workspace seam
- where: src/react/workspace-measure.ts:231 (measure)
- scenario: Wrap a WorkspaceRoot in a div styled `display: inline; overflow: hidden`, for example to let its block child participate in the surrounding flow. CSS does not establish an overflow clip on that ordinary inline box. The workspace nevertheless intersects the root's seam with the inline wrapper's measured padding box, which can hide the seam alongside a visible root.
- evidence: read
- severity: low
- size: line
- cause: overflow clipping only excludes display contents
- confidence: sure

## Zooming breaks inline placement for an inline-block container
- where: src/react/zoomed-footprint.ts:224 (Footprint.settle)
- scenario: In a block scroller, put fixed-viewport Containers with authored `display: inline-block` next to each other. Zoom one out. Its previously boxless wrapper becomes a block-level grid, breaking the inline row and moving the neighboring container to another line. The zoomed container should keep its inline placement while drawing at the smaller scale.
- evidence: read
- severity: medium
- size: function
- cause: footprint frame unconditionally generates a block-level box
- confidence: sure

## A sibling style change can leave stylesheet margin detection stale
- where: src/react/stylesheet-watch.ts:249 (watchComputedStyle)
- scenario: A container that generates a leading overflow margin is under a host matched by `.host:has(.sidebar[style]) .scroll-box { margin-left: 24px; }`. Toggling the sidebar's inline width adds or removes its style attribute while the scroll box stays mounted. The watcher drops the sibling attribute change, so overflow handling can keep its own inline margin over the newly matching stylesheet margin.
- evidence: read
- severity: medium
- size: function
- cause: inline styles outside the ancestor chain are ignored even when selectors depend on them
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts

<!-- done: 6 findings, files read: 13 -->
