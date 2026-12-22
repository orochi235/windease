## A stationary drag preview keeps stale layout coordinates when its target scrolls
- where: src/react/useContainerLayout.ts:329 (useDropContainerLayout)
- scenario: Hover an accepted drop target, keep the pointer still, and scroll the target with the wheel or its scroll container programmatically. The committed screen preview is unchanged and the pointer surface and view retain their identities, so useElementBinding skips the mapping even if the scroll produces a render. A cursor-dependent preview stays at the old layout coordinate until the next drag sample, although the surface under that screen point has moved.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: preview remapping tracks view identity but misses DOM scroll
- confidence: sure

## Runtime stylesheet edits leave overflow origin margins resolved against stale writing axes
- where: src/react/useContainerLayout.ts:584 (observeComputedStyles)
- scenario: A scrolling Container with a nonzero negative-origin extent declares inline marginInlineStart. A theme edits a head stylesheet to switch its inherited direction from ltr to rtl while preserving its sizes and without changing attributes on the container or its ancestors. The hook still treats marginInlineStart as occupying the left edge, so it omits the left overflow margin even though the authored margin now occupies the right edge.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts
- size: function
- cause: computed-style observer misses stylesheet changes
- confidence: sure

## Workspace reveal keeps looking inside a replaced root
- where: src/react/reveal-focus.ts:218 (revealAndFocus)
- scenario: In a workspace without a focus binding, reveal a hidden root by keyboard. Its first wrapper receives fallback focus while a visible focus-capable descendant loads. The host replaces the WorkspaceRoot wrapper for the same visible store node during that wait, then mounts the descendant under the replacement. The handoff keeps its detached fallback and searches that old subtree until timeout, leaving focus on the body after the original wrapper disappears.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts
- size: function
- cause: cached fallback is never revalidated
- confidence: sure

## Rotated overflow frames clip workspace seams on the wrong sides
- where: src/react/workspace-measure.ts:135 (measure)
- scenario: Put a workspace root in a non-square overflow-hidden frame rotated 90 degrees relative to the workspace, with padding or a border on just one side. The code uses the rotated border box's width and height while scaling insets from the frame's unrotated horizontal and vertical axes. The visible clip inset appears on the wrong workspace side, so the seam can extend into clipped space or disappear from visible space.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: function
- cause: axis-aligned inset scaling substitutes for the ancestor transform
- confidence: sure

## Workspace seam measurement ignores path-shaped clipping
- where: src/react/workspace-clip-path.ts:105 (clipPathBounds)
- scenario: A host clips a workspace root pair's ancestor with an exported CSS path such as path("M 0 0 H 400 V 100 H 0 Z") inside a 400 by 300 box. The parser returns undefined for path and measure drops the clip entirely. The workspace's separate seam overlay can display and accept pointer input below the visible 100-pixel region.
- evidence: read
- severity: low
- fix: src/react/workspace-clip-path.ts
- size: function
- cause: supported basic shapes omit path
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

<!-- done: 5 findings, files read: 12 -->
