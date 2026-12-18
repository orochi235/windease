## A fixed-viewport member leaves its child geometry stale after its shell resizes
- where: src/react/focus/usePublishGeometry.ts:262 (usePublishGeometry)
- scenario: Render a member container independently of its parent layout scope with a fixed layout viewport and center its shell with CSS translateX(-50%). Resize the shell through a surrounding grid track while leaving the browser window and the strategy viewport unchanged. The shell's client origin moves, but no window resize, scroll, or observed attribute mutation occurs, and the member has no ResizeObserver. A call to the exported geometry source still returns the child's old document position until another refresh occurs.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only parentless shells observe their own resize
- confidence: likely

## Attaching a shadow root to an existing host can leave its scroll region unobserved
- where: src/react/focus/usePublishGeometry.ts:247 (usePublishGeometry)
- scenario: Mount a container with a custom element already in its shell. Let the custom element asynchronously attach an open shadow root and slot its existing pane children inside a scroller, without changing the light DOM or the shell's size. Attaching the root delivers no mutation to the observer on the shell, and scroll inside the new root does not reach the window. The geometry source keeps reporting the old pane position after scrolling until an unrelated refresh discovers the root.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shadow boundary discovery depends on prior refresh
- confidence: likely

## A CSS-hidden pane in the owning view suppresses geometry from a visible duplicate
- where: src/react/focus/usePublishGeometry.ts:334 (usePublishGeometry)
- scenario: Mount two views of the same container and let the first publish its only child. Hide that child's slot in the first view with display:none while keeping both shells mounted and the second slot visible. The first view removes the child's rect but still claims to draw children because the placement remains in its layout. The refresh cannot promote the second view, so the visible copy has no rect for directional navigation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership uses placements before filtering hidden slots
- confidence: sure

## Files read
src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 6 -->
