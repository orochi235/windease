## The core pixel-ratio observer reads browser globals directly
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: The documented canvas host subscribes in a browser and the core module reads window.devicePixelRatio, calls window.matchMedia and attaches a MediaQueryList listener. Those operations belong in a DOM adapter under the repository's core boundary. A server-side guard only covers the case where window is absent.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser adapter lives in a core module
- confidence: sure

## A first config declaration can overwrite independently resized tracks
- where: src/reconcile.ts:117 (configPatch)
- scenario: A binding starts without a config declaration (prev is undefined). A grid resize or a host config update establishes live tracks.cols as [120, 80]. The binding first declares { tracks: { rows: [90] } }. The early return bypasses the nested merge and updateContainerConfig replaces the entire tracks bag, losing the column widths. Starting from an empty declaration object preserves them.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: absent previous declarations bypass nested patching
- confidence: sure

## A strategy can declare required state without providing a seed
- where: src/layout-types.ts:537 (LayoutStrategy)
- scenario: A custom LayoutStrategy<{ selected: string }> reads state.selected in layout and omits initialState. This typechecks and can be registered with ContainerHost. On the first layout of a fresh container the host supplies undefined and the strategy throws. The type should require a seed for strategies whose state excludes undefined or expose the uninitialized state in the hook inputs.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional initialization paired with nonoptional state
- confidence: sure

## Split previews typecheck with insertion options the split path discards
- where: src/layout-types.ts:339 (LayoutPreview)
- scenario: A custom binding combines its grid-cell preview with a split target and supplies both cell and split to runStrategyForContainer. This typechecks, but the adapter strips cell and the preview only splits ontoId's slot. The declaration also permits insertIndex, which the split path ignores. The two preview modes should make those inputs mutually exclusive.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts, src/react/dnd/useDropPreview.ts
- size: design
- cause: split and insertion fields share one optional-field shape
- confidence: sure

## A raw lifecycle destroy leaves a terminal node registered
- where: src/node.ts:93 (LifecycleCap)
- scenario: A host follows the documented Machine.send API and sends 'destroy' to the lifecycle of a visible, focused panel. The lifecycle reaches its terminal state, but the lifecycle observer only runs focus succession on 'hidden'. The destroyed panel stays in the store and its parent's child order, can remain the focused ID, and cannot be shown again. The public capability should route the event through store teardown or prevent callers from sending it on a registered node.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/machines/lifecycle.ts, README.md
- size: design
- cause: public terminal transition bypasses structural teardown
- confidence: sure

## Raw transit commands can invalidate the next move's transition sequence
- where: src/node.ts:96 (TransitCap)
- scenario: A binding holding a registered child's public transit machine sends 'beginClaim' from idle, a legal command in the published transit table. The next store.moveNode ignores the false return from 'beginRelease' while the machine is claiming. It changes the parent without the releasing transition its observers expect, and reports a releasing-to-claiming event even though the machine made no such transition.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts, src/machines/transit.ts, README.md
- size: design
- cause: public transit writes bypass store ownership of the move
- confidence: sure

## A delayed keyboard move can move a replacement node
- where: src/move.ts:123 (applyMove)
- scenario: A host resolves a move to show a destination before committing it. The source panel unmounts and another panel registers with the same explicit ID in the same parent before confirmation. Applying the saved plan moves that replacement because it only rechecks the ID and parent. An analogous replacement of the destination can receive an old transfer. The plan should verify that it still refers to the node instances that were resolved.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: delayed plans identify node instances only by reusable IDs
- confidence: sure

## Config equality silently drops changes to regular-expression options
- where: src/same-config.ts:21 (sameConfig)
- scenario: A custom strategy uses a RegExp option to select which IDs to place. Changing the declaration from { filter: /^draft/ } to { filter: /^published/ } leaves the old filter in the store. The generic record comparison sees two RegExp objects with no enumerable keys and marks them equal, so reconciliation skips the update.
- evidence: read
- severity: low
- fix:
- size: function
- cause: non-record values compared by enumerable keys
- confidence: sure

## NodeKind documentation omits its effect on drop acceptance
- where: src/node.ts:20 (NodeKind)
- scenario: A host follows the type comment and omits or changes a panel's kind because it uses custom rendering. A destination configured with the documented accepts: { kinds: ['panel'] } then refuses the drop. The core acceptance path reads kind even though the type comment says the core never interprets it and only React uses it.
- evidence: read
- severity: low
- fix: src/constructors.ts, docs/concepts.md
- size: line
- cause: kind documentation predates kind-based acceptance
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 9 findings, files read: 12 -->
