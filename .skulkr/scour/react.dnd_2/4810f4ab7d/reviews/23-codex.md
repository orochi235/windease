## A content-visibility-hidden drop surface still takes drops
- where: src/react/dnd/useDropTarget.ts:70 (useDropRegistration)
- scenario: Put `content-visibility: hidden` on a registered target with an explicit width and height during a drag. The observer notices its painted eligibility change and asks for a hit-test, but the registered reader skips the paint check. The controller still sees the target's own nonempty box and can offer or commit a drop onto it. A hidden drop surface should be excluded from that hit-test.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: paint eligibility only used for invalidation
- confidence: sure

## Detached drop targets fail to regain stationary hover on reinsertion
- where: src/react/dnd/useDropTarget.ts:105 (useDropRegistration)
- scenario: An integration keeps its drop-target ref pointing at the same element while moving that element out of the document and back in separate tasks. On removal the observer disconnects from the old ancestors and starts observing only the detached element. Reinserting it changes the new parent's child list, which is outside that observer. A stationary pointer over the reinserted target keeps the post-removal hover until another refresh.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: observer loses its connection to the document on detachment
- confidence: sure

## Plain CSS flow appends drops in the empty space beside its children
- where: src/react/dnd/useDropIntentTarget.ts:466 (flowDropIntent)
- scenario: A 400 px wide strategyless Zone has ordinary block children A and B, each 180 px wide and stacked on the left. Drop an arrival to the right of A at a height above A's midpoint. The inferred main axis is y, but the hit-test finds no track at that x and returns the end seam, after B. The same y over A inserts before A. Ordinary block flow has one column, so the unused width beside it should use the same y-based seams.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: multi-track cross-axis hit-testing applied to ordinary block flow
- confidence: sure

## Changing the wrapping strategy can leave an out-of-scope tab model stale
- where: src/react/dnd/useStack.ts:49 (useStack)
- scenario: A separate toolbar calls `useStack` for a plain stack with tabs A and B, A selected, and B carrying `placement.floating: true`. Switch the container to a registered `floatingStrategy(stackStrategy)` with `setStrategy`. A remains active, but B becomes a floating pane and should disappear from the toolbar's tabs. Only the parent record changes, and neither the child-record subscription nor the fallback active-ID subscription changes value, so the toolbar keeps B until another render.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: line
- cause: parent strategy read without subscribing to its record
- confidence: sure

## A flowed pager's off-layout tab model reports a tab from the wrong page
- where: src/react/dnd/useStack.ts:93 (useStack)
- scenario: Mount `pageStrategy(stackStrategy)` in flowed mode with two visible children, A and B, and call `useStack` in a toolbar outside the layout scope. Each tab fits alone, but the inner stack reports one unplaced when both are offered, so the pager puts them on separate pages. Show the second page. The toolbar still reports A because its fallback asks the bare stack to select from both children and never applies flowed pagination. The body displays B.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: fallback bypasses flowed page selection
- confidence: sure

## Display-contents grips fail to claim touches on their shadow content
- where: src/react/dnd/useReorderSources.ts:146 (bindGripDisplay)
- scenario: A source with `reorder: 'handle'` uses an open-shadow custom element marked `data-windease-handle` and styled `display: contents`. Its visible grip is a button in the shadow root. Pointer presses through the button qualify as grip presses, but the policy walks only light-DOM children and the stylesheet's child selector cannot reach the button. The host has no box, so a touch swipe over the button can scroll and cancel the pending drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: touch-action applied to light-DOM boxes only
- confidence: sure

## Moving a drop surface with CSS leaves the stationary pointer's hover behind
- where: src/react/dnd/useDropTarget.ts:100 (useDropRegistration)
- scenario: A host using the public `useDropTarget` moves the registered element away from a hovering cursor with a class that applies a CSS translate. The class mutation reaches the observer, but the element remains painted and its ancestors are unchanged, so the observer does not request a hit-test. The old target stays highlighted while the cursor is stationary over the vacated space.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: observed style changes only invalidate eligibility and ancestry
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
