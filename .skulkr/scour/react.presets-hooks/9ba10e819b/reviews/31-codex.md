## Measuring a flow grid drops its named template areas
- where: src/react/measure.tsx:16 (MeasuredContent)
- scenario: Put a CSS-flow Zone inside a placed strip and give the Zone content sizing, `display: 'grid'`, and `gridTemplateAreas: '"tools canvas"'`. Assign its children to the two areas with `gridArea`. The measuring wrapper becomes the grid that actually contains the children. It copies the track sizing but drops the template areas, so the children create implicit tracks instead of occupying the defined cells, and the strip measures that wrong layout.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: line
- cause: missing template-area inheritance
- confidence: sure

## A nested duplicate can publish geometry from the view that lost root ownership
- where: src/react/focus/usePublishGeometry.ts:255 (usePublishGeometry)
- scenario: Mount two placed views of one store root side by side under one GeometryProvider, with a nested container visible in both. The second root owns the published root and immediate child rects. Change the first view's nested viewport or shell padding. Its nested publisher can overwrite the leaf rects and unplaced list even though its root lost ownership. It composes the first view's local geometry with the second view's published slot origin, so navigation can target an area or pane that the owning view does not show there.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: ownership checked only at roots
- confidence: sure

## Geometry subtracts an ancestor scroll twice across a shadow boundary
- where: src/react/focus/usePublishGeometry.ts:271 (usePublishGeometry)
- scenario: Give a Container a scrollRef to an outer scrolling element and portal the layout into a shadow root hosted inside that scroller. After scrolling down 40 px at scale 1, the layout element's bounding rect already moves up 40 px. Element.contains does not cross the shadow boundary, so the publisher subtracts the same 40 px again. Directional navigation refreshes and still compares a pane 40 px above where it is drawn.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: light-DOM containment used for a composed ancestor
- confidence: sure

## Placement geometry misses scroll offsets for slots inside a shadow root
- where: src/react/focus/usePublishGeometry.ts:53 (scrolledSlots)
- scenario: A declarative Zone renders a child through a React portal into a web component's shadow root. The portal target is a scrolling positioned wrapper, and the child's absolute placement box is positioned against it. Scrolling this wrapper moves the slot without changing the strategy rect. A geometry refresh still reports the original position because the scan never enters the host's shadow root to find the placement box.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: slot discovery traverses only light DOM
- confidence: sure

## Page scroll leaves independently measured descendants at old document coordinates
- where: src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)
- scenario: A placed root contains a flow container with a fixed-position descendant, such as a floating tool pane. Scrolling the document leaves that pane stationary on screen but changes its document coordinates. The Document scroll target passes neither relationship check, so only the placing root republishes. Its ordinary document-space slots are unchanged and the flow publisher receives no refresh, leaving the old rect available through useGeometrySource until another trigger refreshes it.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: page scroll excluded from descendant refresh
- confidence: likely

## A measured flex-row pane can keep its fallback width after measuring text
- where: src/react/measure.tsx:21 (MeasuredContent)
- scenario: Put a CSS-flow Zone with display flex and row direction in a horizontal strip, request content sizing on width, and render a label with normal word wrapping whose unwrapped width exceeds the fallback pane width. The wrapper becomes a shrinkable flex item. The observer temporarily sets its width to max-content, but flex layout still shrinks the wrapper to the current pane width. The strip receives the width it already assigned instead of the label's unwrapped width.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx, src/container-host/dom.ts
- size: function
- cause: flex shrink stays enabled during intrinsic width measurement
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 6 findings, files read: 5 -->
