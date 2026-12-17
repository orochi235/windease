## A rolled-back stack can end another stack's initial build window
- where: src/store/container.ts:125 (markPopulating)
- scenario: A transaction creates a container and throws, leaving its queued clear behind. Queue a microtask to register the initial tabs of a new stack, then synchronously create that stack with `show: 'dropped'` and a declared first tab. The old clear runs before the registration microtask and clears the new stack's marker, so the last tab registered takes over. The new stack's own clear is queued after the registration microtask, so the declared first tab should stay selected.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: unscoped microtask survives rollback
- confidence: sure

## Raising a flow pane uses hidden siblings to decide whether it is already on top
- where: src/store/focus/focus.ts:105 (raisedRank)
- scenario: In a flow parent with visible A and hidden B, order [A, B] and no explicit ranks, focus A or call `raise(A)`. A is already the top visible pane, but the store gives A rank 1 and emits `node.placementChanged`. Both React render paths compute paint depths only for visible panes. When B is shown again, A now covers B even though raising the already-top pane should have been a no-op.
- evidence: read
- severity: medium
- size: function
- cause: rank probe includes children that do not paint
- confidence: sure

## An ignored flat activeId write ends a nested stack's build window
- where: src/store/container.ts:110 (writeContainerConfig)
- scenario: Attach a host for `floatingStrategy(stackStrategy)` and create its container with `inner: { activeId: A, show: 'dropped' }`. Before registering the initial tabs, apply `updateContainerConfig(parent, { activeId: A })`. The wrapper still reads the nested selection, but the store resolves the patch in isolation, sees a flat `activeId`, and clears the build marker. Registering A then B in that same task selects B, although the only effective selection declared was A.
- evidence: read
- severity: medium
- size: function
- cause: patch is inspected without the enclosing config
- confidence: sure

## Switching focus to the top pane opens a raise transaction without raising
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: In a desktop with `raise: 'focus'`, use `restoreFocus(A)` to restore a snapshot where B already paints on top. Calling `focusNode(B)` emits a `raise` begin/end pair even though no child is reordered. The same call with no prior focus emits no pair, as tested in `src/store.policies.test.ts`. The prior focus cannot make a raise necessary during handoff, because its listeners run only after commit.
- evidence: read
- severity: low
- size: function
- cause: obsolete pre-commit listener allowance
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

<!-- done: 4 findings, files read: 8 -->
