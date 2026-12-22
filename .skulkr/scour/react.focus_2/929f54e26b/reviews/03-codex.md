## Flow geometry misses the end of a CSS transform transition
- where: src/react/focus/useFlowGeometry.ts:178 (observeFlow)
- scenario: An imperative class toggle starts a translate transition on a flow pane without changing its dimensions. The mutation callback samples during the transition, but no observer runs when the pane settles. A geometry subscriber keeps the old position until an unrelated refresh, while a placed pane gets an end-event refresh.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts if sharing move-event handling
- size: function
- cause: no transition or animation move listeners
- confidence: sure

## Flow geometry ignores host attributes that move or hide panes
- where: src/react/focus/useFlowGeometry.ts:250 (observeFlow)
- scenario: A host toggles a data attribute used in a selector to translate a flow pane or set its visibility to hidden. There is no React render or resize, and the mutation observer filters out the attribute. The registry keeps publishing the previous rectangle until another refresh.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: fixed attribute filter for arbitrary CSS selectors
- confidence: sure

## Shadow flow traversal can publish a nested container's children as its own
- where: src/react/focus/useFlowGeometry.ts:27 (flowPaneElements)
- scenario: A flow host projects another windease container through a component's open shadow root. When a nested container root also has a data-node marker for its own child, the traversal can distinguish it, but a projected plain wrapper with a data-node for a same-store pane belonging to another container is accepted outright. With both containers mounted, the outer refresh can overwrite that pane's geometry even though the outer container does not place it.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: projected pane collection checks store identity without checking parent membership
- confidence: likely

## A visible placement wrapper masks CSS hiding the pane inside it
- where: src/react/focus/usePublishGeometry.ts:145 (scrolledSlots)
- scenario: Render a placed preset with its normal outer data-placement-box and hide the inner preset shell with a class that sets visibility: hidden. The outer wrapper still has visible computed visibility, so the scan accepts it and stops before the actual pane. The publisher continues to report a rect and counts the hidden pane toward this view's ownership, which can prevent a second view showing the pane from taking over.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: slot geometry doubles as the visibility check for nested chrome
- confidence: sure

## Sticky axes discard the placing parent's origin during nested motion
- where: src/react/focus/usePublishGeometry.ts:495 (usePublishGeometry)
- scenario: A placed nested container moves horizontally with settle animation and contains a pane held by CSS sticky along x. During the animation, the placing parent publishes the nested container's target x. The nested publisher composes ordinary children against that target, but the sticky child gets its current on-screen x plus window scroll alone. The sticky child and its siblings are scored in different positions of the same moving container.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: measured sticky coordinate bypasses the parent slot correction
- confidence: sure

## Flow measurements use axis scales for pan under rotation
- where: src/react/focus/useFlowGeometry.ts:128 (measure)
- scenario: Place a flow zone using its own positioned shell with no separate measurable placement wrapper, rotate it 90 degrees with CSS, and apply a view with nonzero x pan. The fallback subtracts a screen x shift and no screen y shift for that pan. The rotated pan moves along screen y, so the measured child geometry is composed against the wrong origin.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: diagonal-only pan conversion in the slot fallback
- confidence: likely

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts

<!-- done: 6 findings, files read: 4 -->
