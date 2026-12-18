## An in-place `deserialize` (every undo) hands focus on from panes it is about to restore, so it reports and announces them as closed
- where: src/snapshot/deserialize.ts:49 (hydrate, the `unregisterNode` loop in `restore`)
- scenario: One root zone with focusable panes `a` and `b`, `b` focused, `bindAnnouncer` attached. The user undoes a resize with `history.undo((s) => deserialize(store, s))`, and `b` is focused in the snapshot too. The wipe calls `target.unregisterNode(root)` while `b` still holds focus, so `succeedFocusLeaving` runs and queues `focus.successor { from: b, to: null, reason: 'destroyed' }`. `restoreFocus(b)` then puts focus back, but the queued event is still delivered at commit, and the announcer says "b closed. Nothing left to focus" although `b` is open and focused. With two roots, the wipe also consults the host's `successorPolicy` and briefly focuses a pane in the second root before destroying that root as well, giving one false succession per root. Expected: a wholesale replacement chooses no successor and announces no closed pane when the pane is still there. Clearing focus before the wipe (`target.blurAll()` inside the transaction) makes `succeedFocusLeaving` return early.
- evidence: read (deserialize.ts:43-61 → store/lifecycle.ts:326 → store/focus/succession.ts:29-91 → focus/announcer.ts:138-143; transaction.ts delivers the queue after commit)
- severity: medium
- fix: src/snapshot/deserialize.ts
- size: line
- cause: wipe runs the ordinary focus-succession path
- confidence: sure

## A migrated split group keeps size limits copied from its first panes after those panes leave
- where: src/snapshot/migrate/v5.ts:258 (migrateToV5, `convert`; limits built by `splitGroupHints`)
- scenario: A v4 snapshot holds a horizontal split of `a` and a nested vertical split of `b` (`hints.maxSize.w` 280) and `c` (no cap). Migration mints group `z:s1` with `hints.maxSize.w = 280`. The user closes or moves `b` out. Nothing recomputes the group's hints, so the group stays capped at 280px and its seam stops there, although the only pane left, `c`, has no cap. The same happens with a `minSize` floor, and with `store.setHints(b, { maxSize: undefined })`. The legacy strategy derived these bounds from the live leaves on every layout (`subtreeMin` / `subtreeMax`), so a departed pane stopped counting. The stale limits are ordinary node hints, so they are also saved into every later snapshot.
- evidence: read (compared with `src/layout/split.ts` before commit 891d7532; no code in src/store updates a group's size hints when its children change)
- severity: low
- size: design
- cause: derived bounds frozen into stored hints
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

<!-- done: 2 findings, files read: 12 -->
