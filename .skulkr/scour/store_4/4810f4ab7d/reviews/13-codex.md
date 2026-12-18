## Metadata and activity reads expose writable store records
- where: src/store/view.ts:109 (View.getMeta and View.getActivity)
- scenario: Set a panel's title with setMeta, then assign store.truth.getMeta(id).title inside a transaction that later throws. The assignment typechecks and mutates the stored bag in place, so the title survives rollback and emits no change event. The same path exists through getActivity and through the published view.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/node.ts
- size: design
- cause: mutable aliases to record data
- confidence: sure

## Rolling back removal can restart a live node iteration indefinitely
- where: src/store/write.ts:207 (NodeRanks.settle)
- scenario: Walk store.truth.nodes.values() and, for each panel, try removing it in a transaction that rejects the removal and is caught by the loop. Rollback restores the panel but clears and re-inserts every entry of the same Map. The live iterator sees those insertions as new entries and keeps revisiting the same panels instead of finishing the pass.
- evidence: read
- severity: medium
- fix: src/store/view.ts
- size: design
- cause: map rebuild invalidates iterator progress
- confidence: sure

## Stacking a floating pane onto a tab in the same container leaves it floating
- where: src/store/wrap.ts:161 (stackNodes)
- scenario: Use floatingStrategy(stackStrategy) with a tiled tab and a floating pane, then stack the floating pane onto the tab. The existing-stack path makes a same-parent move, which only reorders the source. The source retains its floating placement and is still excluded from the tiled tabs. Drag admission also excludes same-parent sources from float docking. Both panes should become tabs of the existing stack.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/tree.ts
- size: function
- cause: stack membership inferred from parent identity
- confidence: sure

## Files read

src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 5 -->

