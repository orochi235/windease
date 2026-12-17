## A flow raise bypasses the focused pane's configured dwell
- where: src/store/focus/focus.ts:138 (raiseIn)
- scenario: Configure a focus dwell, publish two visible panes in a flow parent with `raise: 'focus'`, then focus the lower-ranked pane. The focus transition and rank write mark the same record dirty, and the rank's bypass opens its dwell gate. The publisher can expose the pane's new focus at the next notification instead of waiting for the configured dwell. Focusing the already-top pane takes the normal dwell path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a placement write carries the structural dwell bypass
- confidence: sure

## Raising the top visible flow pane still writes a rank when a hidden sibling is above it
- where: src/store/focus/focus.ts:105 (raisedRank)
- scenario: In a flow parent with A followed by B and equal ranks, hide B and raise A. A is already the top visible pane, but the store counts B and writes a rank to A, emitting a placement change and changing the order in which the panes paint when B is shown again. The flow renderer ranks only visible panes, and raising the top pane should be a no-op.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: store and renderer use different sets of paintable children
- confidence: sure

## Switching focus to an already-top pane emits a spurious raise transaction
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: In a placed parent with `raise: 'focus'` and order [B, A], focus A, then focus C in a different parent. Return focus to A while it still occupies the top slot. The preflight counts A as a potential raise because focus is occupied. The final pass performs no reorder, but the store emits a `raise` begin/end pair. A history subscriber that brackets only composite operations records this ordinary focus change, despite the existing no-pair behavior when focusing an already-top pane from no focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the preflight ignores whether a raise can change anything when focus is occupied
- confidence: sure

## A host attached during an unregister listener settles a removal it never saw
- where: src/store/changes.ts:39 (ChangeChannel.settled)
- scenario: A node.unregistered listener replaces the removed pane with a new node under the same ID, then attaches a ContainerHost and registers the replacement pane's placement control. The old unregister event settles against the current watcher set, so the new host receives it and deletes the replacement's control. A later affordance writes to the store instead of calling the newly registered control. A watcher added during delivery should only settle changes it received.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/container-host/wire.ts
- size: design
- cause: settlement uses a fresh watcher list unrelated to the change notification
- confidence: sure

## An inner raise can lock an outer container before the outer raise edits its order
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Put a desktop group with two implicitly positioned windows inside a raising outer parent, with a sibling after the group. Give both containers `raise: 'focus'`. Attach a desktop host with a viewport and register a placement control that locks the outer parent's `arrange` when the desktop asks it to preserve a window's position during a raise. Focusing the first window plans both raises while the outer parent is unlocked. The inner raise invokes the control and the outer raise then reorders the now-locked parent using the cached plan. The outer order should remain unchanged after the lock takes effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor raise eligibility is checked before earlier raises invoke in-transaction callbacks
- confidence: sure

## An ignored flat activeId ends the initial build window for a nested stack
- where: src/store/container.ts:110 (writeContainerConfig)
- scenario: In one synchronous build, register a floating wrapper around a stack with `config.inner = { activeId: A, show: 'dropped' }` and register A. Apply a flat config patch containing `activeId: A`, then register B. The nested bag still owns selection, so this flat field has no effect on what the stack reads. The store resolves the patch in isolation, treats the flat field as an explicit selection, and ends the build window. B then takes over the nested activeId during initial registration, where the declared selection of A should survive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a partial patch is interpreted without the effective config's nesting
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 6 findings, files read: 8 -->
