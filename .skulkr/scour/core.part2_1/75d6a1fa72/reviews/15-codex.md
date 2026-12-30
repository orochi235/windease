## Declared pin reconciliation throws under a retained destroyed parent
- where: src/reconcile.ts:82 (reconcilePinned)
- scenario: Mount a Zone with a pinned Panel, send `destroy` directly to the Zone's lifecycle, then rerender the still-mounted Panel with `pinned={true}`. The raw transition leaves the Zone registered and its child visible, as in the retained-subtree test. Reconciliation checks only the child's lifecycle and calls `setPinned`, which rejects the destroyed parent even when the pin already holds the right slot. The binding should skip pin reconciliation while its parent is terminal.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing parent lifecycle guard
- confidence: sure

## Headless split previews use the parent’s one-off strategy for new groups with the same strategy ID
- where: src/run-strategy.ts:60 (runStrategyForContainer)
- scenario: Register `stripStrategy` as `strip`, create a parent whose stored strategy ID is `strip`, and call the headless helper with `gridStrategy` as the explicit strategy for this parent, passing the strip registry and a hand-set horizontal split preview. The drop creates a group whose strategy ID is also `strip`. The preview map overwrites the registry entry with the parent's grid strategy, so the group also runs grid and can lay the two panes vertically or fail to place both. The new group should run the registered horizontal strip as it will after the split.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: design
- cause: per-container override keyed globally by strategy ID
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

<!-- done: 2 findings, files read: 10 -->
