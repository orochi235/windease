## A throwing transit entry hook can leave a pane outside both parents' orders
- where: src/fsm.ts:83 (Machine transition dispatch)
- scenario: Register a Node with a custom membership.transit Machine using the standard transitions and an onEnter.claiming hook that notifies the host. If that hook throws, moveNode has already removed the pane from the source order, but has yet to update its membership or insert it in the destination. The pane still names the source and is absent from both layouts. A rejected promise from the same hook is caught and traced.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: function
- cause: entry hooks isolate rejected promises but let synchronous exceptions escape after updating state
- confidence: sure

## An async arm or end observer can cause an unhandled rejection
- where: src/gesture.ts:135 (reportArm)
- scenario: A custom seam uses an async onArm or onEnd callback to announce or log a gesture through a host service. If the service rejects, the returned promise is ignored and the rejection escapes to the host's global handler. Gesture subscribers already catch rejected promises from the same kind of void callback.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: direct observer calls discard promise results
- confidence: sure

## The default release watcher misses releases stopped by descendant handlers
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host follows the repository's CustomSeam story and installs watchRelease without capture. After it loses pointer capture, the user releases over an embedded editor that stops pointerup propagation. The window's bubble listener never sees the release, and the gesture stays active until separately canceled. A capture-phase listener sees the release before the editor.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: line
- cause: the window safety net defaults to the bubble phase
- confidence: sure

## Reordering overlapping windows changes the preview drawing without marking it as a preview
- where: src/layout-node-adapter.ts:368 (runStrategyForContainer)
- scenario: Reorder two overlapping desktop windows that already have explicit x and y placement. The tentative order changes their z values while every x, y, w and h stays the same. The adapter returns the visibly reordered drawing with isPreview unset, so ContainerHost reports false and React leaves the preview flags off.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: line
- cause: preview comparison omits rect.z
- confidence: sure

## A projected prune ignores the stack's configured tab fallback
- where: src/layout-node-adapter.ts:270 (runStrategyForContainer)
- scenario: A stack shows the middle tab of three, an autoPrune group with one pane, and has fallback 'next'. Preview moving that pane out of the group and onto the surrounding stack as an insertion. The group disappears from projected items but config.activeId still names it, so the preview shows the first tab. On commit the prune unregisters the group and the store selects the next tab.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/store/move/settle.ts
- size: function
- cause: projection removes the selected tab without applying departure selection
- confidence: sure

## A reentrant lifecycle change is emitted after its transaction ends
- where: src/fsm.ts:81 (Machine transition dispatch)
- scenario: A store node.transitioned listener reacts to a panel becoming visible by calling store.transact(() => store.hideNode(id), 'hide after show'). The machine changes to hidden immediately, but the store's lifecycle observer is queued behind the current visible transition. transaction.end fires first, and only afterward does the store emit the hidden transition. A history integration listening to transitions and transaction brackets sees the hide outside the operation that performed it.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/store/lifecycle.ts
- size: design
- cause: the store's lifecycle observer shares the deferred delivery queue with public subscribers
- confidence: sure

## A comparison can overwrite a newer snapshot at capacity
- where: src/history.ts:138 (commit)
- scenario: A history with capacity 1 compares an incoming snapshot to the current one. The comparison calls a synchronous host hook that publishes another tracked edit, whose listener pushes a newer snapshot. The nested push evicts the old entry and leaves the same array and cursor 0. The original commit accepts the stale comparison and evicts the newer edit in favor of the older incoming snapshot.
- evidence: read
- severity: low
- fix: src/history.ts
- size: function
- cause: the reentrancy guard checks array identity and cursor but misses replacement of an entry at the same cursor
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/layout-node-adapter.ts

<!-- done: 7 findings, files read: 12 -->
