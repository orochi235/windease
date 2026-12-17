## Losing geometry ownership leaves stale unplaced children in the registry
- where: src/react/focus/usePublishGeometry.ts:300 (usePublishGeometry)
- scenario: A fixed-viewport root publishes a capacity-limited layout with an unplaced pane. Hide its shell with CSS display:none while keeping the root mounted and refresh geometry. The hook withdraws its rectangles but skips deleting its unplaced entry and clears the ref needed to delete it later. Even after unmount, useGeometrySource can still return false for that pane's placement when no renderer answers the question.
- evidence: read
- severity: medium
- size: function
- cause: eligibility cleanup requires continued ownership
- confidence: sure

## Placed containers keep publishing descendant rectangles under display:none
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: Give a placed nested Zone a fixed viewport and hide its shell via CSS while leaving its store lifecycle visible. The shell now has a zero bounding box. The hook falls back to the parent's slot origin and keeps publishing the nested Zone's child placements even though none of the children has a rendered box. Geometry consumers still receive those descendant rectangles.
- evidence: read
- severity: low
- size: function
- cause: the rendered-shell check gates only root publication
- confidence: sure

## A newly mounted shadow scroller can leave placement geometry stale
- where: src/react/focus/usePublishGeometry.ts:372 (usePublishGeometry)
- scenario: A descendant mounts an open shadow host and portals a placed pane into its inner scroller through a local state update, with no resize or render of the containing layout. The scroll listener setup has no registration for that newly added shadow root. Scrolling inside it moves the pane but never reaches the window listener because element scroll events are not composed. The published pane position stays at its previous offset until an unrelated refresh discovers the shadow root.
- evidence: read
- severity: low
- size: function
- cause: shadow scroll subscriptions update only during publication
- confidence: sure

## Offscreen height probes ignore changes in strip padding
- where: src/react/measure.tsx:91 (unplacedMeasureWidth)
- scenario: A 200px-wide vertical strip with overflowMode 'unplaced' and 24px padding places a content-height paragraph at 152px. Shorten the strip until the pane becomes unplaced, then remove the padding and give the strip enough height for the paragraph at 200px but not at 152px. The probe stays at 152px because the viewport width is unchanged. The stale wrapping height keeps the pane unplaced even though it would fit.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: wrapping width cache ignores changes in strategy configuration
- confidence: sure

## Measuring only a flow container's width breaks vertical flex alignment
- where: src/react/measure.tsx:22 (inheritedLayout)
- scenario: Put a width-content-sized flow Zone in a horizontal strip that gives it a fixed cross-axis height. Give the Zone display:flex, flexDirection:'column', justifyContent:'space-between', and two short children. The measurement wrapper inherits space-between but has max-content height and flex-grow zero. The outer Zone has only one flex item, and the wrapper has no spare height to distribute, so both children bunch at the top instead of occupying opposite ends of the Zone.
- evidence: read
- severity: low
- size: function
- cause: the measurement wrapper uses intrinsic height on an allocated axis
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
