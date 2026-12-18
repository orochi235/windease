## An in-place `deserialize` reports the focused pane as closed, with a focus succession nobody asked for, even when the snapshot restores that pane focused
- where: src/snapshot/deserialize.ts:46 (hydrate, `restore`)
- scenario: One root `z` holds panel `editor`, visible and focused, and an announcer is bound (`bindAnnouncer`). The host undoes a change with the documented `history.undo((snap) => deserialize(store, snap))`, and `snap` also has `editor` focused. `target.unregisterNode(rootId)` runs while focus is still inside the doomed tree, so `unregisterSubtree` → `succeedFocusLeaving` → `succeedFocus` emits `focus.successor { from: 'editor', to: null, reason: 'destroyed' }`. The event is queued and delivered after commit, when `editor` is back and focused, and the announcer says "editor closed. Nothing left to focus". With several roots, it also asks `successorPolicy`, focuses a pane in the next doomed root (raising it if configured), and repeats for each root, so listeners hear a chain of successions to panes of the old tree. A wholesale replacement should drop focus before the teardown and choose no successor: the snapshot decides focus.
- evidence: read
- severity: medium
- size: line
- cause: old roots are torn down with focus still held, so removal runs focus succession
- confidence: sure

## A legacy split whose gutter was never dragged loses the first-pane-wins sizing and leaves a blank strip
- where: src/snapshot/migrate/v5.ts:198 (migrateToV5, `flatten`)
- scenario: A v4 snapshot has a `split` container with visible children `a` and `b`, both with `placement.size: { w: 240 }`, and no `container.state`. Missing state is the ordinary case: the v4 `ContainerHost` wrote split state only when a gutter was dragged, and used `initialState` on the fly otherwise. The legacy strategy gave `a` 240px and `b` the remainder (556px of 800). Migration takes the "state is not a recognizable split tree" path, which never calls `preserveFirstExplicitSize`, so both panes keep `w: 240`. Strip renders explicit sizes as written, so 316px of the container is blank. The same snapshot with a saved tree is migrated correctly (the test "gives the first explicit legacy split width priority" covers only that path). When state is absent, the flat path should also drop the main-axis size that the legacy default tree ignored, which is the last visible pane's when the pane before it is sized too.
- evidence: read
- severity: medium
- size: function
- cause: explicit-size precedence is applied only on the saved-tree path
- confidence: sure

## A migrated split group keeps size limits derived from panes that have since left it
- where: src/snapshot/migrate/v5.ts:262 (migrateToV5, `convert`; hints from `splitGroupHints`)
- scenario: A v4 tree is `a | (b / c)`, where `b` has `hints.maxSize: { w: 280, h: 200 }` and `c` has none. Migration mints group `z:s1` and stores `hints.maxSize.w: 280` on it as the group's own hint. The user then closes `b` or drags it out. `c` has no limit, but the outer strip still caps `z:s1` at 280px, and nothing recomputes or clears the minted hint. Derived `minSize` floors go stale the same way, holding the outer seam off for a pane that is gone. The legacy strategy computed `subtreeMin` / `subtreeMax` from the current items at each layout or drag, so the limit left with the pane.
- evidence: read
- severity: low
- size: design
- cause: a value derived from children is frozen into the group's intrinsic hints
- confidence: likely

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

<!-- done: 3 findings, files read: 12 -->
