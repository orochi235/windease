## Migrated splits use preferred sizes in place of the documented equal division

- where: src/snapshot/migrate/v5.ts:46 (stripConfigFor)
- scenario: Save a v4 horizontal split at its default ratio with two visible panes, no placement sizes, and a 200px preferred width on the first pane. At 800px with a 4px gutter, the old split gives each pane 398px. The migrated strip gives the first pane 200px and the second 596px. The README promises that a split whose ratios are discarded comes back evenly divided.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: strip fill treats preferred extents as pixel requests while legacy split layout ignored them
- confidence: sure

## Synthetic split groups keep pane limits after the panes change

- where: src/snapshot/migrate/v5.ts:258 (migrateToV5)
- scenario: Restore a horizontal split with a nested vertical split whose two panes have 200px minimum widths. The nested group receives its own 200px minimum. Lower both panes' minima with store.setHints, or replace both with smaller panes, and the outer seam still cannot shrink the group below 200px. The synthesized bound should follow the panes that currently occupy the group.
- evidence: read
- severity: medium
- fix: src/layout/strip/extent.ts
- size: design
- cause: aggregate child limits are persisted as intrinsic group hints
- confidence: sure

## Unlocking a migrated split leaves its synthetic seams locked

- where: src/snapshot/migrate/v5.ts:259 (migrateToV5)
- scenario: Restore a v4 split with lock.arrange on its container and at least one nested seam. Clear that lock on the original node with store.setLock. The outer seam responds again, but the nested seam still refuses dispatch because the generated group owns an independent copy of the original lock. Before migration there was only one arrangement lock for all those seams.
- evidence: read
- severity: medium
- size: design
- cause: inherited legacy restrictions become independent group locks
- confidence: sure

## In-place hydration hands focus to outgoing roots that will also be destroyed

- where: src/snapshot/deserialize.ts:51 (hydrate)
- scenario: Replace a store with two visible roots A and B and focus inside A, using a snapshot that focuses a new root C. Removing A first runs ordinary focus succession and can focus B. Removing B runs succession again. The committed event stream reports both departures, and the focus announcer can say that B closed and there is nothing left to focus while C already holds focus. A wholesale restore should retire the outgoing forest together and apply only the saved focus.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/focus/succession.ts
- size: design
- cause: per-root removal picks successors inside the outgoing forest
- confidence: sure

## Hydration silently drops serialized focus after a move into a hidden container

- where: src/snapshot/deserialize.ts:61 (hydrate)
- scenario: Focus a visible panel, hide a different destination container, and move the focused panel into it using store.moveNode. Move settlement retains focusedId, so serialize writes the panel as focused. Validation accepts those agreeing focus fields, but restoreFocus refuses the hidden ancestor and the hydrated store returns blurred. The save and load paths should agree on which focus is valid, with a move into a hidden branch clearing or handing off focus before it can be saved.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/snapshot/validate.ts
- size: design
- cause: move settlement and snapshot restoration enforce different focus eligibility
- confidence: sure

## Legacy split conversion reverses trailing pins that collide in the shorter order

- where: src/snapshot/migrate/v5.ts:294 (migrateToV5)
- scenario: Save a v4 split with visible children a, b, c and d, followed by hidden panes h1 and h2 pinned at slots 4 and 5. The tree splits a from a nested subtree containing b, c and d. Conversion reduces the root order to four entries, and both old pin indices clamp to slot 3. h1 wins slot 3 and h2 falls into slot 2. When shown, the panes appear in reversed order. The two surviving pins should compress into the last two slots in their original order, as store removal does.
- evidence: read
- severity: low
- size: line
- cause: independent slot clamping discards conflicting held indices
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/migrate/v6.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 6 findings, files read: 12 -->
