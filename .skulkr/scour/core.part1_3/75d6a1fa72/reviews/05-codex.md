## A no-op history transaction can erase redo when node metadata contains a Date
- where: src/history.ts:26 (sameTransactionSnapshot)
- scenario: Use serialize(store) for history and put a Date in node metadata, which the snapshot guide explicitly supports for in-memory snapshots. Undo a step, then begin and end a history transaction with a fresh serialization of the unchanged store. Each serialization structured-clones the Date. The comparator rejects the two Date instances and commits an extra entry, truncating redo even though the store did not change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default transaction equality rejects cloned Date values
- confidence: sure

## A resize lock on a pane withheld by overflow freezes the outer seam
- where: src/layout-node-adapter.ts:343 (hasLockedStripDescendant)
- scenario: Put a vertical strip inside a horizontal one. Give the inner strip a 200px height and two 150px panes with `overflowMode: 'unplaced'`. Lock the second pane's resize. The inner layout withholds it, but the outer seam treats it as drawn and freezes the group width. Moving that seam changes only width and cannot make the second pane fit vertically.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: function
- cause: descendant selection accounts for count capacity but omits extent capacity
- confidence: sure

## Nested limits hooks receive no measurements for content-sized children
- where: src/layout-node-adapter.ts:280 (derivedLimits)
- scenario: A custom nested strategy uses its child's measured content width as the minimum width in `limits`, falling back to zero before measurement. Its `layout` receives the child's 240px measurement, but the outer strip's limits query still passes an item with no `natural`, even when the inner host already has that measurement. The outer seam can shrink the group below the content minimum its strategy declares.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: recursive item projection drops the nested host's natural sizes
- confidence: sure

## Attaching a nested host can leave the outer seam cached with a stale resize lock
- where: src/layout-node-adapter.ts:332 (hasLockedStripDescendant)
- scenario: Lay out an outer strip containing an inner strip with a resize-locked leaf before mounting an inner host. The outer seam caches frozen bounds. Mount the inner host with an `includeChild` filter that excludes the locked leaf and still draws another leaf. With no collapse policy and no tree write, host registration does not invalidate the outer layout. The fresh inner layout excludes the leaf, while the outer layout keeps reporting the frozen seam until another invalidation.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/focus/strategy-visibility.ts
- size: design
- cause: outer lock projection depends on nested host selection without tracking changes to it
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 4 findings, files read: 8 -->
