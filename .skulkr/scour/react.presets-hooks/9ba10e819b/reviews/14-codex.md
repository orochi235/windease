## A throttled move drops geometry for a pane still rendered in its source container
- where: src/react/focus/usePublishGeometry.ts:224 (usePublishGeometry)
- scenario: Set `throttle.notifyMs` to 100 and move a visible pane between containers. During the notify window the source still renders the pane from its published record. Pressing a navigation key refreshes geometry, which reads the destination parent from truth and removes the rect for the pane still on screen. The destination's foreign preview should be excluded while the published source keeps its rect.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: published placements filtered by truth membership
- confidence: sure

## Scrolling inside a placed container leaves its descendant geometry stale
- where: src/react/focus/usePublishGeometry.ts:80 (usePublishGeometry)
- scenario: Use the nested scroller arrangement from `src/react/Container.root-origin.test.tsx`, with a scroller between the outer layout shell and the inner container's placement wrapper. Scroll it by 40 pixels. The root's capture listener republishes only the outer layout, whose own bounds and placement rects are unchanged. The nested container has no scroll listener and receives no origin change, so `useGeometrySource().rectOf(pane)` keeps the old Y coordinate until another render or an explicit geometry refresh. The published position should follow the scrolled pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: viewport events refresh only root publishers
- confidence: sure

## A content-sized pane measures floated content as zero height
- where: src/react/measure.tsx:37 (MeasuredContent)
- scenario: In a vertical strip, set a pane's `hints.sizing.h` to `'content'` and render a 96-pixel-tall floated thumbnail as its only content. The measurement div is an ordinary auto-height block, so the float contributes no height. The observer reports zero even though the thumbnail needs 96 pixels, and the strip sizes from that incorrect measurement.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: line
- cause: measurement box does not establish a block formatting context
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

`src/react/presets.tsx` is absent at `2af46dfe04426bb98a2bdd86925eeb88330cd9a2`.

<!-- done: 3 findings, files read: 4 -->
