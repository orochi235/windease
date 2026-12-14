## A throwing machine entry hook can leave a node detached midway through a move
- where: src/fsm.ts:82 (Machine[SEND_OBSERVED])
- scenario: Register a panel with a typed Machine<TransitState, TransitEvent> using the standard transit table and an onEnter.claiming hook that throws while notifying an integration. moveNode removes the panel from the old parent's childOrder before sending beginClaim. The entry hook throws after the machine changes to claiming, and the move aborts before changing membership or adding the panel to the destination. The panel still names the old parent, which no longer lists it. A hook failure must leave the tree internally consistent.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: synchronous entry-hook exceptions escape an accepted transition
- confidence: sure

## The default window release watcher misses events stopped by a child widget
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host uses the exported watcher with its default options as a lost-capture fallback. The pointer is released over a nested widget whose pointerup handler stops bubbling, so the window never receives the event and the gesture remains active until another cleanup path runs. A release fallback should observe the event before descendant handlers can stop it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: release listeners default to the bubble phase
- confidence: sure

## Gesture types accept async commits that can mutate after cancellation
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A TypeScript host supplies an async drop commit that awaits a permission check and then calls store.moveNode. The void callback type accepts it. Release invokes it, rejects the returned promise as a callback result and ends the gesture as cancelled, yet the callback resumes after the check and still moves the node. The synchronous callback contract needs to reject this binding at compile time.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: the void callback type admits promises and the runtime check runs after invocation
- confidence: sure

## History types accept async restores that can desynchronize the store and cursor
- where: src/history.ts:59 (HistoryController.undo and redo)
- scenario: An editor passes undo an async restore callback that awaits loading a saved snapshot and then calls deserialize(store, snap). TypeScript accepts the callback. Undo throws and resets the cursor, but the callback later hydrates the older snapshot outside push suppression. The editor can show the older document with the cursor still on the newer entry, or record the restore as a new edit. The synchronous restore constraint needs to reject this callback at compile time, as Store.transact does.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: restore callbacks use void return types that accept promises
- confidence: sure

## A stack registered under a different name previews the wrong active pane on arrival
- where: src/layout-node-adapter.ts:292 (runStrategyForContainer)
- scenario: Register stackStrategy as 'tabs', set show to 'dropped' and activeId to an existing child, and preview an insertion from another container. The old child stays active and isPreview is false because the incoming pane is withheld. moveNode selects the incoming pane through showArrival, which checks show regardless of the registered strategy name. The preview should select the same pane as the move.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: preview selection adds a strategy ID restriction absent from the move
- confidence: sure

## Same-parent previews miss changes to desktop stacking order
- where: src/layout-node-adapter.ts:366 (runStrategyForContainer)
- scenario: Preview reordering two desktop panes whose rectangles overlap, with placement x and y fixed. The tentative desktop layout changes their z values and therefore which pane is in front. The adapter compares the baseline rectangles without z, leaving isPreview unset. ContainerHost reports false and React omits active preview treatment even though it received reordered placements.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the placement comparison omits stacking depth
- confidence: sure

## A headless placeholder can change the layout while the host reports no preview
- where: src/layout-node-adapter.ts:352 (runStrategyForContainer)
- scenario: A headless host uses ContainerHost.setPreview with a placeholder insertId and an insertItem before it creates the arriving node, and uses shelfStrategy, which has no fast preview path. The adapter inserts and lays out the placeholder but sets incoming only for a source with store membership. ContainerHost reports isPreview false even though the placeholder displaced real panes in its returned placements.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: an inserted preview item counts as incoming only if it already has store membership
- confidence: sure

## A stack preview loses the active-tab fallback when the source group prunes
- where: src/layout-node-adapter.ts:280 (runStrategyForContainer)
- scenario: A stack has children A, G, B in that order, activeId G and fallback 'next'. G is an autoPrune group containing just S. Preview inserting S at the end of the outer stack. The adapter removes G from projected items but leaves activeId pointing at G, so the stack shows A. On committing the same move, pruning G runs the store fallback and selects B. The preview should show B.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: structural preview projects group removal without projecting stack fallback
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

<!-- done: 8 findings, files read: 12 -->
