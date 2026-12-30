## Multi-node pin placement scans the order once per moving child
- where: src/pinning.ts:102 (placeRunRespectingPins)
- scenario: A host calls moveNodes to move hundreds of selected cards in a large board. For each selected card, placement scans the combined order with includes, then scans the selection again with indexOf to deduplicate it. A full-row move grows quadratically despite distinct IDs already being in a Set and membership being indexable in one pass.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated linear membership and duplicate checks
- confidence: sure

## Headless previews override descendant strategies registered under the root's strategy ID
- where: src/run-strategy.ts:60 (runStrategyForContainer)
- scenario: A headless caller draws a strip container using a per-call strategy and supplies a registry containing a different strip implementation under the same ID for nested containers. The resting layout passes that registry through. Showing a hand-authored drop preview into the root replaces the registry entry globally, so an unhosted nested strip without its own previous draw uses the root's override to calculate its limits and the preview can assign it a different extent.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: root override applied to a shared strategy lookup
- confidence: sure

## Config equality ignores the starting cursor of global and sticky regular expressions
- where: src/same-config.ts:58 (sameLeaf), src/same-config.ts:40 (snapshotConfig)
- scenario: A custom strategy receives a global RegExp in a config bag and makes a local copy preserving lastIndex to search from a caller-supplied offset. When a render replaces it with the same pattern and flags at offset 6, reconciliation treats the declarations as equal and retains the earlier offset. Passing the same configuration to a hand-set split preview also drops the offset because snapshotConfig clones the RegExp with lastIndex reset to 0.
- evidence: read
- severity: low
- fix:
- size: line
- cause: RegExp comparison omits cursor state
- confidence: sure

## Reconciliation discards inherited options from a supported nested config
- where: src/reconcile.ts:351 (scopedConfigPatch)
- scenario: Use desktopStrategy(columnStrategy) with inner set to a ColumnOptions instance whose prototype getter returns cols = 2, as in src/layout/config-check.test.ts. Change an outer option such as iconFrom while leaving that instance in the declaration. readScope accepts it and the inner diff has no enumerable column settings to edit, but mergeConfigRecord spreads the instance into a plain object. The column strategy loses the getter and falls back to its default column sizing.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: nested merge flattens class-backed options
- confidence: sure

## Declared pin reconciliation throws after direct destruction of the parent
- where: src/reconcile.ts:82 (reconcilePinned)
- scenario: A host directly sends destroy to a registered container's lifecycle machine, leaving the container and its children registered. Before unregistering the tree, a binding reconciles pinned: true for a surviving child. The guard checks the child's lifecycle, then calls setPinned on the destroyed parent and raises move-destroyed-parent. The binding should skip pin reconciliation when the parent can no longer accept an order change, as sibling-order reconciliation already does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing parent lifecycle check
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
