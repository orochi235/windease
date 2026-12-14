## Stacking into an existing stack can dissolve the destination and then throw
- where: src/store/wrap.ts:107 (stackNodes)
- scenario: A nested autoUnsplit stack has one tab, an autoPrune container O. O contains an autoPrune container P whose only child is the source pane. With no locks, call stackNodes(source, O, { id }). The preflight checks only whether the source is directly under O. The move empties P, pruning P and then O. The stack now holds only the source, so it auto-unsplits and lifts the source to the outer parent. The final activeId update throws for the missing stack after all those changes. The operation should detect the cascade before moving anything.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight only checks one level of pruning
- confidence: sure

## A new stack discards the grid cell it inherits from its target
- where: src/store/wrap.ts:170 (stackNodes)
- scenario: Stack a pane onto an unpinned grid child with placement.cell set. The new stack copies the destination cell, then reorderInParent clears it as it moves the newly appended wrapper into the target's slot. Grid auto-placement can put the replacement in a different cell. The wrapper should keep the target's cell, as splitInto preserves it at the corresponding step.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper reorder clears the copied cell
- confidence: sure

## Splitting siblings can throw after their old parent auto-unsplits
- where: src/store/wrap.ts:254 (splitInto)
- scenario: Nest an autoUnsplit strip with two panes A and B under another container and set its zoom to B. Call splitInto(A, B, ...). After the second move, the old strip has only the new wrapper, so it dissolves and lifts the wrapper. The final zoom update targets the destroyed strip and throws. The same failure occurs with an autoUnsplit stack whose activeId names B. The config rewrite should only run if the wrapper still occupies a slot in the original parent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: config update assumes the original parent survived
- confidence: sure

## Wrapping a zoomed child can exit zoom by leaving its old ID in config
- where: src/store/wrap.ts:222 (splitInto), src/store/wrap.ts:154 (stackNodes)
- scenario: Split a zoomed tab in a surviving stack, or stack onto a zoomed pane in a surviving strip. The wrapper replaces the child, but zoom still points at the child that moved into the wrapper. The parent's layout falls back to ordinary tabs or strip sizing. The wrapper should take over the zoomed slot as it already does when splitInto wraps a zoomed strip pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom transfer is limited to splitInto under a strip
- confidence: sure

## A node registration listener can interrupt a wrap after it has started mutating the tree
- where: src/store/wrap.ts:154 (stackNodes), src/store/wrap.ts:225 (splitInto)
- scenario: A host listens to node.registered and unregisters a placeholder when its replacement group is registered. If that placeholder is the wrap source, the listener runs during registration of the wrapper and unregisterNode succeeds. The wrap then fails when it tries to move the missing source, leaving the new wrapper and possibly the already-moved target behind. The wrap needs the same structural callback guard that prevents listeners from interrupting an in-progress move or unregister.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: wrapper transactions lack a structural callback guard
- confidence: sure

## reorderInParent accepts a placement option it never applies
- where: src/store/store.ts:253 (reorderInParent)
- scenario: A grid caller wants an indexed reorder with a new cell and passes { arrivalPlacement: { cell: { col: 2, row: 0 } } }. The call typechecks, but reorderInParent ignores the patch and can clear the old cell, while moveNode to the same parent applies the patch. The reorder options should reject arrivalPlacement unless reorder implements it.
- evidence: read
- severity: low
- fix: src/store/options.ts, src/store/move/reorder.ts
- size: design
- cause: move and reorder share an options type
- confidence: sure

## Resubscribing during notification can hang publication
- where: src/store/store.ts:85 (Store constructor)
- scenario: A subscriber listens once for a store change, unsubscribes in its callback and immediately re-arms for the next change. Each subscription creates a new Set entry, and the live Set iterator visits that entry during the same notification. The callback runs indefinitely for one change. A replacement subscription should first see the next notification.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: live subscriber iteration
- confidence: sure

## A skipped tick reports that an active turn has finished
- where: src/store/turn.ts:46 (tick)
- scenario: The existing turn test feeds tick(Number.NaN) between valid ticks during an animation. A driver using the documented tick return value to schedule its next call would stop after that skipped sample and leave the turn pending. Skipping an invalid timestamp should still report the active turn so the driver can deliver the next valid sample.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalid time shares the idle return
- confidence: sure

## A forced source-first split can be rejected for an auto-unsplit that the old parent's lock blocks
- where: src/store/wrap.ts:300 (wrapKeepsTarget)
- scenario: A parent with lock.arrange contains an autoUnsplit group with two children, source A and sibling B. Call splitInto(A, group, { id, axis: 'x', edge: 'start', force: true }). The preflight predicts that removing A will dissolve the group. In this order the group would still be under its original parent when A leaves, and automatic unsplit separately respects that parent's arrange lock. The target would survive and the forced move could wrap it. Preflight should account for the actual move order and the locks automatic unsplit honors at that step.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coalescence prediction ignores the enclosing arrange lock
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 9 findings, files read: 3 -->
