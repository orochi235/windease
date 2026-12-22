## Flow geometry stays stale after a transform transition finishes
- where: src/react/focus/useFlowGeometry.ts:177 (useFlowGeometry)
- scenario: Toggle a class that transitions a flow pane's translate while its dimensions stay fixed. The mutation measures at the start of the transition, but neither ResizeObserver nor the scroll listeners report its final position. The geometry source can retain the starting position until another refresh, despite documenting updates at transition completion.
- evidence: read
- severity: medium
- size: function
- cause: no transition or animation completion listeners for flow measurements
- confidence: sure

## Flow geometry ignores custom attributes that move panes without resizing them
- where: src/react/focus/useFlowGeometry.ts:250 (useFlowGeometry)
- scenario: A host toggles a data-state attribute imperatively on a wrapper to change the CSS order of equal-sized flow panes. The attribute filter drops the change and the observed sizes are unchanged, so the published rects keep the old order. The placed publisher observes the same class of attribute change.
- evidence: read
- severity: medium
- size: line
- cause: attribute allowlist excludes host CSS selectors
- confidence: sure

## Detached placed containers keep publishing geometry
- where: src/react/focus/usePublishGeometry.ts:382 (usePublishGeometry)
- scenario: A React host renders a zone into a portal element, then detaches the portal element from the document while leaving the portal mounted. The ancestry watcher schedules a refresh, but visibility does not test connection. The zone retains ownership and publishes placements from its detached zero-size frame, potentially overriding a connected view of the same zone. Detaching should withdraw that view's geometry until it reconnects.
- evidence: read
- severity: medium
- size: line
- cause: geometry eligibility omits DOM connection
- confidence: sure

## CSS-sticky axes use the wrong origin inside a settling placed container
- where: src/react/focus/usePublishGeometry.ts:494 (usePublishGeometry)
- scenario: A placed group moves with a settle transition while its own placed children include a CSS-sticky row. If the group's strategy position is 100 pixels ahead of its current slot on the sticky axis, ordinary child rects include the 100-pixel composition delta but the sticky child's measured coordinate uses only window scroll. The registry temporarily reports the sticky child 100 pixels behind its neighbors in the composed space.
- evidence: read
- severity: medium
- size: line
- cause: measured sticky coordinates discard the parent slot's composition delta
- confidence: sure

## Flow harvesting can overwrite another container's child geometry
- where: src/react/focus/useFlowGeometry.ts:32 (flowPaneElements)
- scenario: A same-store pane is rendered through a portal into light DOM that a different flow container's shadow slot projects. The composed walk accepts its data-node marker based on store identity alone. The receiving container then publishes that pane against its own origin and can overwrite the rect from the pane's actual parent. Each publisher should restrict its harvest to children of its container.
- evidence: read
- severity: medium
- size: function
- cause: DOM harvesting checks store identity without checking membership
- confidence: likely

## Slotted pane attributes can change outside the geometry observers
- where: src/react/focus/usePublishGeometry.ts:290 (usePublishGeometry)
- scenario: A shell inside an open shadow tree renders a pane through a slot whose assigned element lives in the host's light DOM. Change an attribute on that assigned element so it becomes visibility:hidden. The attribute change produces neither a resize nor slotchange. Mutation observation of the shell, shadow tree and ancestor attributes misses the assigned element, so the pane retains its rect until another refresh. Flow geometry has the same observation gap.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM subtree observers do not follow slot assignments
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts

<!-- done: 6 findings, files read: 4 -->
