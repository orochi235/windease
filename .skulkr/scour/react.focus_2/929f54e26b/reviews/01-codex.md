## Flow geometry stays at the start of a completed transform transition
- where: src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)
- scenario: A custom flow host has a pane inside an open shadow root. A class toggle in that root starts a translate transition on the pane. The attribute observer measures near the start, translation leaves the observed size unchanged, and the flow hook never listens for transition completion in that shadow root. The placed publisher only discovers descendant shadow roots while scanning placements, which are empty in flow. A later geometry-source read can still return the old position after the pane stops moving.
- evidence: read
- severity: medium
- size: function
- cause: flow observation omits motion completion events
- confidence: sure

## Flow measurement misses visibility changes driven by custom data attributes
- where: src/react/focus/useFlowGeometry.ts:251 (useFlowGeometry)
- scenario: A host toggles data-muted on a wrapper inside a flow container's open shadow root, where [data-muted] .pane sets visibility: hidden. The pane keeps its size and the flow mutation observer ignores data-muted. The placed publisher does not scan this shadow root because the flow layout has no placements. The geometry source still reports the old rectangle as placed until another refresh.
- evidence: read
- severity: medium
- size: line
- cause: fixed mutation attribute filter for arbitrary CSS
- confidence: sure

## CSS-hidden flow panes are still counted as peers after a reorder
- where: src/react/focus/useFlowGeometry.ts:114 (useFlowGeometry)
- scenario: Three panes are in a flow zone. The host hides the middle pane with CSS and then reorders the focused pane. Flow measurement drops the hidden pane's box but publishes only the drawn IDs, so the public geometry source reports unknown placement and the reorder announcer counts all three panes.
- evidence: read
- severity: medium
- size: function
- cause: flow measurements discard known hidden pane IDs
- confidence: sure

## CSS-hidden placed panes are reported as having unknown placement
- where: src/react/focus/usePublishGeometry.ts:400 (usePublishGeometry)
- scenario: A strip places three panes and the host applies display: none to the middle pane's slot without changing the store. The publisher sees the hidden slot and removes its rect, but only reports the strategy's unplaced list, which omits that pane. useGeometrySource().isPlaced returns undefined even though the renderer knows the pane is hidden. The focus announcer can still count the hidden sibling in the position it announces after a reorder.
- evidence: read
- severity: medium
- size: function
- cause: hidden DOM slots omitted from exclusions
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts

<!-- done: 4 findings, files read: 4 -->
