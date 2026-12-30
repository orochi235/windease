## Declarative pin reconciliation throws when the registered parent has been destroyed
- where: src/reconcile.ts:85 (reconcilePinned)
- scenario: A container receives a raw lifecycle destroy while its live child remains registered. Reconcile that child's unchanged `pinned={true}` prop on the next binding render. The parent still has a container and allows pins, so reconciliation calls `setPinned`, which throws `move-destroyed-parent` even for the pin already in place. Reconciliation should skip the terminal parent, as sibling-order reconciliation already does.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: line
- cause: guard checks the child's lifecycle only
- confidence: sure

## The headless layout helper runs a strategy for a flow container
- where: src/run-strategy.ts:53 (runStrategyForContainer)
- scenario: Register a container with `hints.render: 'flow'` and visible children, then call the documented headless layout helper with its strip strategy. The helper calls the strategy and returns placed rects even though the flow contract says it runs no strategy and produces no placements or affordances. A mounted ContainerHost on the same node returns flow without calling the strategy.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: line
- cause: missing flow-mode guard at the headless entry point
- confidence: sure

## Snapshotting split-preview config breaks lookups keyed by another option
- where: src/same-config.ts:32 (snapshotConfig)
- scenario: Pass a custom split strategy config with a plain object `selected` and a `Map` of widths keyed by that object. A pure strategy that reads `options.widths.get(options.selected)` gets the declared width on commit. The hand-preview snapshot clones `selected` but retains the original Map key, so the same lookup misses and can draw a different width.
- evidence: read
- severity: medium
- fix: src/same-config.ts
- size: function
- cause: independent cloning of values that share identity with collection keys
- confidence: likely

## Flattening a wrapper config drops a live raise policy for its inner desktop
- where: src/reconcile.ts:388 (scopedConfigPatch)
- scenario: Use `floatingStrategy(desktopStrategy())` with a declaration of `{inner: {drag: true}}`. Imperatively add `raise: 'click'` to that inner desktop's live config, then change the declaration to `{drag: true}`. Before reconciliation, `raiseModeFor` reads the live policy for desktop windows. Flattening drops the policy because `forwardedOptions` excludes every container key, so clicking a desktop window stops raising it even though the declaration never owned the policy.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: container-wide key filter applied to an option the nested desktop reads
- confidence: sure

## A custom sibling sort can commit a new pin and immediately displace it
- where: src/reconcile.ts:490 (reconcileChildOrder)
- scenario: With an unpinned order `[A, B]`, a custom sort calls `store.setPinned(A)` once when A becomes the primary pane and returns `[B, A]`. The callback is allowed to call the public setter, and pinning commits A at slot 0. Reconciliation uses the pin set it captured before the call and passes an exact order to `setChildOrder`, moving A to slot 1. If the callback adds a child instead, an old-length order can throw `reorder-not-permutation`.
- evidence: read
- severity: low
- fix: src/reconcile.ts
- size: function
- cause: child membership and pin snapshot is stale after caller code runs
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
