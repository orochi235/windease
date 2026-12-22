## A replacement headless strategy can answer for the previous arrangement
- where: src/focus/strategy-visibility.ts:222 (focusLayoutInputs)
- scenario: On an unthrottled store, draw a headless stack, then switch it to a strip, reorder a pane, and draw the strip inside one transaction. The events arrive after the new draw. When reorderedPeers projects the previous stack, its parent record carries the old strategy ID but shares the lifecycle identity of the current parent. The current note makes this projection run the strip, so the old visible order includes tabs that were withheld by the stack. This can suppress the announcement when a sibling moves and the focused child's index stays fixed even though its visible peer count changed.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless layout note matched by lifecycle alone
- confidence: sure

## Cycle and directional navigation reject an ancestor that direct navigation can enter
- where: src/focus/navigable.ts:130 (navigableLeaves)
- scenario: A headless host changes an assigned page and lays out the newly visible group's children, while its outer geometry still reports the group unplaced from the previous page. Give the group a null rect, the children usable rects, and have isCurrent report false for the group's old measurement. A navigation policy returning a child can enter the group because canNavigateWithin accepts the current layout's open answer. Cycle and directional navigation skip the whole group before consulting that answer.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: line
- cause: unconditional stale placement veto before the shared visibility check
- confidence: sure

## A known built-in layout cannot override stale unplaced geometry on arrival
- where: src/focus/revealed.ts:87 (undrawnGeometry)
- scenario: In a headless store with geometry but no attached host or layout note, focus a pane in a strip with usable geometry, then change the source to a layout that withholds it and update the geometry before moving it to a built-in stack where it becomes the first visible tab. A geometry source that only implements isPlaced and rectOf can still say unplaced for that ID until the destination draws. The built-in stack's showing projection already confirms the pane is open, but the arrival check treats the old unplaced answer as current because there is no host or note. The move announcement omits the position of the new stack's only reachable pane.
- evidence: read
- severity: low
- fix: src/focus/revealed.ts
- size: line
- cause: built-in visibility answers excluded from the stale geometry check
- confidence: sure

## A move announcement uses resting layout visibility during an active drag
- where: src/focus/announced-order.ts:44 (reachableArrivals)
- scenario: Use a collapse policy that opens a narrow empty drawer while a compatible item is dragged, and move the focused editor within the store while that drag is active. If the drawer is an otherwise reachable sibling in the destination strip, it contributes to the current visible ordinal. reachableArrivals gives the drag to the geometry check but asks childrenShowing for the resting layout, which classifies the drawer as collapsed or small. withGeometry returns that refusal before considering the drag, so the editor's position or peer count is understated.
- evidence: read
- severity: low
- fix: src/focus/announced-order.ts
- size: line
- cause: active drag omitted from the tree visibility projection
- confidence: sure

## Selecting a tab on another page can leave a floating wrapper with invalid state
- where: src/focus/arrangement.ts:203 (arrangementOf)
- scenario: Mount floatingStrategy(pageStrategy(stackStrategy)) with a sized floating pane and tiled tabs on pages 0 and 1. Leave the container's stored state unset, which normally lets the renderer initialize it for layout. Call store.setActiveChild for the tab on page 1. pageStateFor constructs and stores { inner: { page: 1 } } from the unset state. The next floating layout sees a defined state, skips initialization, and throws when savedPlacement calls Object.hasOwn on its missing at map.
- evidence: read
- severity: high
- fix: src/focus/arrangement.ts
- size: function
- cause: nested page selection constructs partial wrapper state
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 12 -->
