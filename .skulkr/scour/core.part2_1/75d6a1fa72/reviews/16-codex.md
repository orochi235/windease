## Flattening a desktop config discards a live inner option when the new declaration names its outer counterpart
- where: src/reconcile.ts:368 (scopedConfigPatch)
- scenario: With desktopStrategy(gridStrategy), declare { inner: { cols: 2 } }, then use updateContainerConfig to add overflowMode: 'unplaced' to the live inner grid bag. Change the declaration to { overflowMode: 'scroll' }. The outer desktop should scroll and the grid should keep its live unplaced mode. The flattening test excludes the shared key because next.outer names it, then removes inner and filters the grid's overflowMode out of the flattened patch. The grid loses its independent setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer declaration suppresses preservation of a distinct inner value
- confidence: sure

## First headless hand preview misses the incoming tab selection for a caller-supplied stack
- where: src/run-strategy.ts:58 (runStrategyForContainer)
- scenario: Register a destination under the custom strategy ID 'tabs' with { activeId: 'a', show: 'dropped' }, a visible tab 'a', and no host or store registry. On the first draw, call runStrategyForContainer with stackStrategy and a hand preview inserting visible tab 'b' from another parent. The registry passed to runPreview can draw the stack but the trial's ordinary insert calls moveNode before the headless strategy is noted. Store arrival selection has no strategy for 'tabs', so the preview still shows 'a'. If the caller first draws the resting stack, the same preview shows 'b'.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview trial runs before the headless strategy is available to store hooks
- confidence: sure

## Sampling a split config breaks lookups by an object key passed elsewhere in the same config
- where: src/same-config.ts:32 (snapshotConfig)
- scenario: Supply a hand split preview for a custom registered strip whose options include { selected, widths: new Map([[selected, 120]]) }, with selected a plain object. Its layout reads widths.get(selected) to size the selected pane. The host snapshots split.config, cloning selected while leaving the Map key at its original identity, so the lookup returns undefined in the preview even though it returns 120 with the original config.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inconsistent object identity across sampled config fields
- confidence: sure

## Updating a declared inner options instance strips its readable class properties
- where: src/reconcile.ts:351 (scopedConfigPatch)
- scenario: Use desktopStrategy(columnStrategy) with { inner: new ColumnOptions(2) }, where ColumnOptions exposes cols through a getter backed by a private field. The repository's config-check tests explicitly support readable getters in nested options. Change the declaration to new ColumnOptions(3). Reconciliation diffs only own enumerable fields of each instance, then spreads the live instance into a plain object. The resulting inner bag has no cols, so the column strategy falls back to its default instead of using 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opaque options instance treated as a mergeable plain bag
- confidence: sure

## Splitting siblings can move the target's replacement across a pinned predecessor
- where: src/pinning.ts:187 (placeReplacementInSlot)
- scenario: In a parent ordered [source, pin, target, tail], pin the second child at index 1 and split source onto target in that same parent. The replacement should take the target's side of the pinned predecessor, yielding [tail, pin, wrapper] while pin holds index 1. The original predecessors are source and pin. The replacement code drops source because it left and drops pin because it is pinned, then chooses the first free slot and finishes at [wrapper, pin, tail].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: surviving pinned predecessors are omitted from replacement positioning
- confidence: sure

## Files read

src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/response-limit.ts
src/run-strategy.ts
src/same-config.ts

<!-- done: 5 findings, files read: 10 -->
