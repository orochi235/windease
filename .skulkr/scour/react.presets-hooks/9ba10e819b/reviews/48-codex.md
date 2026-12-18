## A placed pane hidden by CSS still reports focus geometry
- where: src/react/focus/usePublishGeometry.ts:415 (usePublishGeometry)
- scenario: In a placed container, use a CSS class to hide one pane's placement box while leaving its node visible in the store and the strategy still placing it. The hook checks concealment on the container shell only. Its slot walk still finds the hidden box, and the projection still publishes a nonempty rect and reports the pane placed, so keyboard navigation can choose a pane the browser cannot focus.
- evidence: read
- severity: medium
- size: function
- cause: concealment checked on shell but omitted for child slots
- confidence: sure

## A layout-only root view can suppress a duplicate view's rendered pane geometry
- where: src/react/focus/usePublishGeometry.ts:317 (usePublishGeometry)
- scenario: Mount a visible root with a chrome-rendering Container, then mount a second Container for the same root without chrome under the same GeometryProvider. The second view has no rendered child placements, but isRoot lets it take ownership. On the queued refresh the first view removes its child rects because it no longer owns the root. The panes still mounted and visible in the first view lose their directional navigation geometry.
- evidence: read
- severity: medium
- size: design
- cause: a root-only publisher claims ownership of child geometry
- confidence: sure

## Published pane rectangles discard strategy depth
- where: src/react/focus/usePublishGeometry.ts:424 (usePublishGeometry)
- scenario: Render two overlapping windows with desktopStrategy, then read their rectangles with useGeometrySource().rectOf. Both report z: 0 even though desktop supplies different depths and the React host paints them at those depths. The public rectangles lose the ordering information, including after a raise that changes depth alone.
- evidence: read
- severity: low
- size: line
- cause: hardcoded depth and a rect comparison that omits depth
- confidence: sure

## Changing a pane's shadow slot can leave its published scroll offset stale
- where: src/react/focus/usePublishGeometry.ts:219 (usePublishGeometry)
- scenario: In an open shadow host below the publishing shell, put two named slots in scrollers with different existing scroll offsets. Change the light-DOM placement box's slot attribute to reassign it. The strategy placement and shell size stay the same, and the browser fires slotchange rather than scroll. The publisher observes only class, style and hidden attributes and does not listen for slotchange, so the published rect retains the old scroller's offset until another geometry refresh.
- evidence: read
- severity: low
- size: function
- cause: slot redistribution does not invalidate the slot walk
- confidence: sure

## A measured flow pane can keep block layout after its CSS switches to grid
- where: src/react/measure.tsx:69 (MeasuredContent)
- scenario: Give a content-height flow Zone a stylesheet rule that uses block display by default and grid display at a media breakpoint. Mount below the breakpoint, then cross it while the Zone's assigned width stays fixed. The measurement element retains its inline flow-root from the last React commit, so its children stay in block flow and the measured height stays the block height. The parent can switch display without a React commit, and observing the same-sized measurement box does not rerun this effect.
- evidence: read
- severity: medium
- size: function
- cause: a computed display decision is written inline only on React commits
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
