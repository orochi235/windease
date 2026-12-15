## Collapse policies see children that the prospective emptiness check removed
- where: src/collapse.ts:120 (resolveCollapseFor)
- scenario: Give a horizontal container a 200 px drawer with one visible panel. Its strategy uses canAccept to admit at most 300 px of panes, and its collapse policy checks the drawer's children through input.getNode and returns zero only when none are visible. Drag the 200 px panel out into the container. The prospective check skips the departing panel and calls the policy, but the policy still finds the visible child. Admission counts 400 px and rejects a drop whose settled extent would be 200 px.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/split.ts, src/focus/strategy-visibility.ts
- size: function
- cause: policy reader bypasses the departure projection
- confidence: sure

## Dropping into an ancestor can dissolve the destination outside the projected order
- where: src/drop-departure.ts:9 (projectDeparture)
- scenario: Put one auto-pruning group inside an auto-unsplitting destination, with a single draggable pane in the inner group. Drop the pane directly into the destination. The store inserts it, prunes the empty inner group, then unsplits the destination because the arrival is now its only child. The pane ends up in the grandparent. The projection stops at the destination and never reports that replacement, so controlsDeparture allows this drop to rewrite a controlled grandparent's order without calling its callback.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: destination treated as exempt from coalescing after a prune
- confidence: sure

## A promoted hidden survivor can leave its new parent empty while admission still sees it open
- where: src/drop-departure.ts:46 (projectDeparture)
- scenario: A horizontal container contains a 200 px drawer A, whose only visible child is auto-unsplitting group B. B holds a 200 px draggable pane and one hidden sibling. With collapse(), moving the pane into the outer container lifts the hidden sibling into A, leaving A collapsed. The drop projection still sees visible B in A's child order and supplies no collapse extent. A strategy whose canAccept admits at most 300 px therefore rejects the 400 px projection even though the settled layout needs 200 px.
- evidence: read
- severity: medium
- fix: src/collapse.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: promoted child is projected as a row item only, leaving nested visibility unchanged
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
