## Hydration drops focus from a round-tripped pane moved under a hidden container
- where: src/snapshot/deserialize.ts:60 (hydrate)
- scenario: Focus a visible pane, then move it into an already-hidden container. The move accepts the hidden destination and preserves the focused ID and machine state. Serialization records both, and validation accepts their agreement. Hydration calls restoreFocus, whose hidden-ancestor guard leaves the new machine blurred and focusedId null. Restoring a snapshot should reproduce the saved focus, or the store should enforce the same focus rule when moving the pane so it cannot emit that state.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts, src/store/move/settle.ts
- size: function
- cause: move and hydration apply different focus eligibility rules
- confidence: sure

## In-place hydration can retain roots created by an outgoing strategy hook
- where: src/snapshot/deserialize.ts:51 (hydrate)
- scenario: A custom ContainerHost strategy's depart hook registers a root when one of its children is destroyed, for example to park a replacement panel. Hydrating in place unregisters the old roots and invokes that hook synchronously while cascading through the old children. The new root was absent from the copied rootIds and survives beside the incoming snapshot's roots. Wholesale replacement should leave exactly the incoming tree.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/participants.ts
- size: design
- cause: wholesale replacement runs synchronous departure hooks during a fixed-list wipe
- confidence: sure

## Migrating a nested split can reverse pinned siblings outside the saved tree
- where: src/snapshot/migrate/v5.ts:303 (migrateToV5)
- scenario: A saved split tree covers visible panes a, b and c, with b and c in one branch. Two hidden siblings h1 and h2 hold slots 3 and 4 in [a, b, c, h1, h2]. After b and c become one group, the new root order has four positions. Both old pins clamp to slot 3, so h1 claims it and h2 is filled into slot 2. Hydration then pins them in their reversed order. The last two positions can hold h1 and h2 in their original order.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: pin targets clamp independently after multiple children become one group
- confidence: sure

## Migrated splits leave unused space when the remainder pane has a maximum size
- where: src/snapshot/migrate/v5.ts:134 (preserveFirstExplicitSize)
- scenario: Save a 600px-wide legacy horizontal split with a 4px gutter, both panes requesting 200px, and the second pane capped at 250px. The legacy split uses the first request, then moves its seam to honor the second pane's cap, yielding 346px and 250px. Migration removes the second request but leaves the first as a fixed 200px strip width. The strip stops the second pane at 250px and leaves 146px unused. The migration loses the legacy treatment of the second pane's cap independently of any saved ratio.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a fixed strip extent cannot absorb space rejected by the remainder pane
- confidence: sure

## Legacy split migration can permanently hide retained panes behind its capacity cap
- where: src/snapshot/migrate/v5.ts:201 (migrateToV5)
- scenario: A legacy split with recursive:false already has three registered panes, which the legacy strategy permits the host to register and lays out when they are visible. Hide the third and save with no initialized split state. The flat migration counts only two visible panes and writes maxItems:2. Showing the third after reload changes its lifecycle to visible, but strip keeps it unplaced. The higher cap used to preserve already-saved panes needs to account for those that can be shown again.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: migration counts current visibility instead of saved panes
- confidence: sure

## Migrated split groups retain stale size bounds after their children change
- where: src/snapshot/migrate/v5.ts:264 (migrateToV5)
- scenario: Restore a horizontal split whose right branch is vertical. One of that branch's panes has maxSize.w of 240px, and its sibling has no width cap. The migration saves 240px as the new group's own width cap. If the capped pane is closed or its cap is raised through setHints, the outer seam still treats the group as capped at 240px. The legacy split derived that cap from the current children, so the old bound stopped applying as soon as the child changed.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts
- size: design
- cause: derived child constraints are saved as independent group hints
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 6 findings, files read: 11 -->
