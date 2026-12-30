## A split preview breaks config lookups keyed by another option
- where: src/same-config.ts:32 (snapshotConfig)
- scenario: A custom strip strategy uses `options.sizes.get(options.selected)`, where `sizes` is a Map keyed by pane descriptor objects and `selected` is one of those descriptors. Supply both in the documented hand-set split config. The preview sample keeps the Map's original keys but clones the plain selected descriptor. The lookup misses in the preview even though it succeeds against the supplied config.
- evidence: read
- severity: low
- size: function
- cause: the config sample preserves collection key identity without preserving references to those keys elsewhere in the sample
- confidence: sure

## Selecting another Map key can be ignored by config reconciliation
- where: src/same-config.ts:98 (sameConfig)
- scenario: A custom strategy receives a stable Map keyed by two distinct plain objects with identical fields and uses another option, `selected`, to look up one of them. Switch `selected` from the first key to the second on a declarative render. The Map compares equal by identity and the selected objects compare equal structurally, so reconciliation keeps looking up the first value.
- evidence: read
- severity: low
- size: design
- cause: structural comparison does not account for references into identity-keyed collections
- confidence: sure

## Headless layout runs the strategy for a flow container
- where: src/run-strategy.ts:97 (runStrategyForContainer)
- scenario: Set a container's `hints.render` to `'flow'` and call the public headless layout helper with strip and a visible child. The helper runs strip and returns a placement. Flow promises strategy-free layout and no placements or affordances, and other core strategy lookups treat this container as having no strategy.
- evidence: read
- severity: medium
- size: function
- cause: the headless entry point never checks the container render mode
- confidence: sure

## A declarative pin can throw after its parent is directly destroyed
- where: src/reconcile.ts:83 (reconcilePinned)
- scenario: Keep a bound pinned child registered under a container and send the parent's raw lifecycle machine `destroy`. The parent record and its child membership remain registered. On the next binding reconciliation, the child passes the destroyed-child check, but `setPinned` throws `move-destroyed-parent` even when the pin was already in place. Reconciliation should skip the dead parent, as sibling-order reconciliation does.
- evidence: read
- severity: medium
- size: line
- cause: pin reconciliation checks the child's lifecycle but misses the parent's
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

<!-- done: 4 findings, files read: 10 -->
