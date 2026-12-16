## Duplicate nested layouts can mark a visibly placed pane unplaced
- where: src/react/focus/usePublishGeometry.ts:255 (usePublishGeometry)
- scenario: Mount narrow and wide views of the same nested strip under a GeometryProvider, with overflow that unplaces a pane only in the narrow view. The wide view publishes its rect, but both non-root publishers unconditionally claim the container's unplaced entry. If the narrow view publishes last, useGeometrySource.isPlaced returns false for the pane even though its visible rect is in the registry. Root duplicates already gate both publications on ownership of the live origin.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: nested rect and unplaced publications have independent ownership
- confidence: sure

## A measured flow grid loses its named grid areas
- where: src/react/measure.tsx:5 (inheritedLayout)
- scenario: Put a flow Zone in a vertical strip with hints.sizing.h set to content. Use CSS grid-template-areas on the Zone and grid-area on its child panels. Measurement turns the inner wrapper into the grid that actually lays out the panels. It inherits the track dimensions but not grid-template-areas, so the panels' named areas resolve against a different grid and can create implicit tracks. The pane positions and measured height should reflect the declared areas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: measurement grid omits grid-template-areas
- confidence: sure

## A nested layout misses scroll events inside a descendant shadow root
- where: src/react/focus/usePublishGeometry.ts:128 (usePublishGeometry)
- scenario: A placed root renders a group whose chrome portals a nested Container into a custom element's shadow root. Inside the nested Container, a relative overflow wrapper scrolls its pane slots without a scrollRef, as supported for intervening scrollers in Container.root-origin.test.tsx. The nested publisher registers a measurement but no scroll listener. The root listens only on the window and the shadow roots enclosing its own shell, and the inner scroll event does not cross its shadow boundary. Published child rects keep their old positions until something else refreshes the registry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll listeners cover only the root publisher's ancestor chain
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
