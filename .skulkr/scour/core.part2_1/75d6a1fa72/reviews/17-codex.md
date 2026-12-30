## Rebuilt cyclic strategy options overflow config comparison
- where: src/same-config.ts:68 (sameConfig)
- scenario: A custom graph layout takes a plain options bag with a graph of records linked both from parent to child and from child back to parent. A declarative binding rebuilds the same graph on its next render. Comparison follows the back edge repeatedly and throws a RangeError before reconciliation can proceed. Live strategy options allow this graph when the host does not persist configs as JSON.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: function
- cause: recursive comparison has no visited pair tracking
- confidence: sure

## A hand-set split preview overflows when its options contain a graph with back edges
- where: src/same-config.ts:34 (snapshotConfig)
- scenario: A host previews a split whose custom wrapper options include a graph of plain records with back edges, such as children pointing back to their parent. The host snapshots the split config in src/container-host/inputs.ts when setting the preview. Recursion follows the back edge until it throws. These options are valid for a live strategy, and the preview should capture them without throwing.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: function
- cause: recursive snapshot has no visited object tracking
- confidence: sure

## Snapshotting split options breaks lookups through object-valued Map keys
- where: src/same-config.ts:32 (snapshotConfig)
- scenario: A custom layout receives split options `{ selected: card, widths: new Map([[card, 180]]) }` and computes `options.widths.get(options.selected)`. Setting a hand preview copies the plain card under `selected` but keeps the original card as the Map key. The preview loses the width and draws with its fallback, while a direct split with those options still finds 180.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: function
- cause: snapshots preserve collection keys but break aliases to those keys
- confidence: sure

## A declared pin throws when its registered parent is directly destroyed
- where: src/reconcile.ts:83 (reconcilePinned)
- scenario: Keep a Zone and its pinned Panel mounted, directly send destroy to the Zone's lifecycle machine, then render the same JSX again. Direct destruction keeps both records and the child's parent link. The child's ordinary pin reconciliation reaches `setPinned`, which checks the parent's lifecycle before even checking whether the pin already holds and throws `move-destroyed-parent`. The declarative pin should skip a terminal parent as sibling-order reconciliation does.
- evidence: read
- severity: low
- fix: src/reconcile.ts
- size: line
- cause: pin reconciliation checks the child's lifecycle only
- confidence: sure

## The placement type promises that dragging a split gutter clears fixed sizes
- where: src/node.ts:177 (MembershipCap)
- scenario: Use `store.split` to produce a strip group, set a pane's fixed width with `patchPlacement`, and drag the gutter. The strip gutter can write a new fixed width instead of clearing it and reverting the panes to ratio control as the placement type's documentation says. Splitting and resizing the resulting strip are separate operations, so a caller relying on the documented reset keeps a fixed pane on subsequent container resizes.
- evidence: read
- severity: low
- fix: src/node.ts, docs/concepts.md
- size: line
- cause: placement documentation conflates a split operation with a strip gutter drag
- confidence: sure

## Flattening desktop options can discard a changed grid resize declaration
- where: src/reconcile.ts:364 (scopedConfigPatch)
- scenario: For `desktopStrategy(gridStrategy)`, declare `{ resizable: true, inner: { resizable: false } }`, then use `updateContainerConfig` to turn desktop window resizing off in the live outer config. On the next render declare flat `{ resizable: true }`. The desktop declaration is unchanged, so its live false should survive, while the grid declaration changed from false to true and should enable track resizing. Reconcile computes the new inner true, discards it because the outer owns the key, and removes `inner`. The grid reads the live outer false. Both values can be represented by retaining the nested bag.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: flattening drops explicitly changed inner shared values when the live outer value differs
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

<!-- done: 6 findings, files read: 10 -->
