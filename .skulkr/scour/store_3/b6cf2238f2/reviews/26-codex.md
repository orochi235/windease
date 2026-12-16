## A redundant pinned reorder suppresses the event for a real reorder
- where: src/store/move/reorder.ts:75 (applyReorder)
- scenario: Pin A at index 0 in [A, B], and have a node.pinnedChanged listener reconcile A by calling reorderInParent(A, to) when its pin moves. Reorder A to 1. The listener's same-index call replaces the order array with an equivalent [B, A] and emits no reorder. The original call sees a different array and skips its reorder event too, leaving event-driven consumers without the 0-to-1 change.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: equivalent reorder replaces child order identity
- confidence: sure

## A release listener can enter claiming before the move updates parent links
- where: src/store/move/transit.ts:19 (releaseForMove)
- scenario: Subscribe to the pane's transit machine, as in the raw transit cases in src/store.structural-observers.test.ts. On releasing, send beginClaim. The machine and store report claiming while the pane still belongs to the old parent. After the links change, the move's own beginClaim is refused because the machine is already claiming. If a release listener instead also destroys the empty destination through its lifecycle machine, destination validation throws and the pane remains claiming in its original parent because cleanup only settles releasing machines.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: release phase is unchecked after synchronous transit callbacks
- confidence: sure

## A destination lock applied during release is ignored by the move
- where: src/store/move/transit.ts:23 (releaseForMove)
- scenario: In a node.transitioned listener for the moving pane entering releasing, set lock.accept on the destination. Both moveNode and moveNodes then validate only whether the destination still has a live container and attach the pane under the newly locked destination. A lock set even slightly earlier, in transaction.begin, is consulted. Release is still before either parent link changes, so the move can refuse here and return the transit machine to idle.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: revalidation checks target structure without checking permissions
- confidence: sure

## A throttled render can mix future container settings with published children
- where: src/store/reads.ts:45 (getContainerView)
- scenario: A React read follows the external-store subscription pattern in src/react/stories/Controlled.stories.tsx, with a throttled Store. During a pending update, an unrelated React render can read the new order or configuration through getContainerView while getNode and getChildren still show the published tree. For example, register a new pane during a notify window and render before it publishes. An order display backed by getContainerView lists the pane before the rendered container has it. Readers need a published container view for rendering and an explicit truth read for mutation planning.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/split.ts, src/reconcile.ts, src/react/presets/shell/PresetShell.tsx, src/react/dnd/useStack.ts
- size: design
- cause: container view reads truth through an unqualified selector
- confidence: sure

## Files read
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts

<!-- done: 4 findings, files read: 7 -->
