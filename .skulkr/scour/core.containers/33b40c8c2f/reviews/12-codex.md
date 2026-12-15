## The projected unsplit survivor keeps placement keys the committed unsplit clears
- where: src/drop-departure.ts:33 (projectDeparture)
- scenario: Put two children in an autoUnsplit group inside a desktop container. Give the survivor `placement.layer: 'top'` in its group and leave the group's own layer unset. Drag the other child out. The projected survivor has the top layer in the desktop, but `unsplitNode` clears every survivor placement key except the managed pin before applying the group's placement. Preview and acceptance should see the same layer as the committed move.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: partial placement clearing in the projection
- confidence: sure

## An edge-refusal rule typechecks when cell drops are disabled
- where: src/container-config.ts:41 (DropConfig)
- scenario: A typed grid configuration uses `drop: { cell: false, fit: 'refuse' }`. Both React bindings silently discard `fit` and still allow ordinary insertion. The type should reject the contradictory setting, including a refusal rule with no cell mode, so a caller fixing an edge-clipping problem can tell that the rule is inactive.
- evidence: read
- severity: low
- size: design
- cause: cell mode and cell-fit policy declared independently
- confidence: sure

## Departure projection ignores automatic coalescence locks during lock suspension
- where: src/drop-departure.ts:15 (projectDeparture)
- scenario: In a synchronous `withLocksSuspended` callback, preview and then move the only tab from an autoPrune group that carries `lock.destroy`. The projection marks the empty group removed because `isLocked` returns false under suspension. The move leaves the group in place because automatic pruning checks the stored lock even under suspension. The same mismatch affects autoUnsplit with a stored destroy lock or a grandparent arrange lock.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: suspension-aware checks used for automatic cleanup
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
