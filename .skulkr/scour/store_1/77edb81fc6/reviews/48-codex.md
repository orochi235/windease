## Selecting a tab in an assigned pager writes to the wrong config bag
- where: src/store/container.ts:203 (setActiveChild)
- scenario: Host an assigned pageStrategy(stackStrategy) with two visible tabs on the shown page and inner.activeId set to the first. Calling store.setActiveChild(parent, second) writes a top-level activeId because live stack lookup stops at the pager. The pager forwards inner to the stack, so the first tab stays onscreen.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout/page.ts
- size: design
- cause: preview-only traversal of pager inner options
- confidence: sure

## Changing auto-prune leaves a synchronous host layout read stale
- where: src/store/container.ts:323 (setAutoPrune)
- scenario: A ContainerHost includes a child group only when child.container?.autoPrune is false. Warm its layout cache, call store.setAutoPrune(group, true), and immediately read layout() on an unthrottled store. The group's new record is already published, but layout still includes the group until the subscriber microtask because the mutation emits no change for the host to invalidate on. setAutoUnsplit has the same gap.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/container-host/wire.ts
- size: design
- cause: container flag writes have no synchronous invalidation
- confidence: sure

## An inner raise can make the outer raise target a stale ancestor
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Parent O has raise: 'focus' and children G and H, with H on top. G is a desktop with raise: 'focus' and overlapping children A and B. Focus A so G reorders and its host calls a placement owner to preserve an implicit cascade position. If that owner moves A into H, the outer iteration still raises G in O because it captured the original ancestor pairs before invoking the inner host. The raise puts A's former branch over A's current branch.
- evidence: read
- severity: medium
- size: function
- cause: ancestor pairs retained across synchronous placement callbacks
- confidence: sure

## Focusing an already topmost pane emits a raise transaction
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: In a desktop with raise: 'focus', focus the lower pane by raw focus.send to keep the order intact, then call store.focusNode on the topmost pane. No pane moves, but transaction.begin and transaction.end report label 'raise' because an existing focus makes pendingRaises include every configured parent. A history consumer bracketing on the pair sees a raise step for an ordinary focus handoff.
- evidence: read
- severity: low
- size: function
- cause: potential raises reserve a public pair before any reorder is needed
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
