## Metadata and activity getters expose unjournaled writes to store records
- where: src/store/view.ts:109 (View.getMeta and View.getActivity)
- scenario: After setting a pane's title or activity, assign a new value through `store.truth.getMeta(id).title` or `store.truth.getActivity(id).status` inside a transaction that throws. These assignments typecheck and change the live record, survive rollback, and emit no change event. The same writes are available through the published view, where they can change what a subscriber reads without a publication.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: design
- cause: mutable aliases to the stored bags escape through view getters
- confidence: sure

## Rolling back a removal can restart a live node iterator indefinitely
- where: src/store/write.ts:207 (NodeRanks.settle)
- scenario: A caller walks `store.truth.nodes.keys()`, tries to unregister each candidate in a transaction, and throws and catches a veto when the removal would leave its workspace invalid. The rollback restores the candidate and clears and reinserts the entire backing map. The existing Map iterator visits the reinserted first candidate again, so a veto on the first candidate can make the loop hang.
- evidence: read
- severity: medium
- fix: src/store/view.ts, src/store/store.ts
- size: design
- cause: rollback restores insertion order by rebuilding the exposed live Map
- confidence: sure

## Cached wrap trials miss the target's floating-host measurements
- where: src/store/wrap.ts:184 (stackNodes) and src/store/wrap.ts:325 (splitInto)
- scenario: Drag a pane to stack or edge-split onto a floating content-sized pane with both dimensions measured and no fixed or preferred size. The trial uses the target host's natural size to set the new group's preferred size. If that measurement changes during the hover, the same plan can reuse the previous group's record and preview its old size, although committing the drop measures again and creates a differently sized group. `prepareFloatWrap` reads the float host directly, while `captureTrialInputs` only observes reads routed through `readTrialSize` and the drag engine's separate natural-size tracker only observes its own callback. The original target is already inside the wrapper when the admission check reads the parent's children.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/trial.ts
- size: function
- cause: floating replacement sizes bypass trial dependency tracking
- confidence: likely

## Appending to an existing stack overrides its arrival policy
- where: src/store/wrap.ts:164 (stackNodes)
- scenario: Give an existing stack `activeId: editor` and leave `show` unset. From host code call `store.stackNodes(tool, editor, { id: unusedWrapper })` with a visible tool from another container. The editor is replaced on screen by the tool because the existing-stack branch sets `STACK_ARRIVAL` unconditionally. The Store method describes this branch as an ordinary move, and an ordinary move preserves the selected editor in this configuration. The README also says appending keeps the existing stack's configuration.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts, src/dnd/structuralDrop.ts
- size: design
- cause: imperative stack append hard-codes the drag-drop selection override
- confidence: sure

## Files read

src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 4 findings, files read: 5 -->
