## A child inserted before memoized siblings is sorted to the end
- where: src/react/ParentContext.tsx:133 (useChildRegistry.snapshot)
- scenario: An uncontrolled Zone contains a nested keyed list of memoized components that render Panels under a stable LayoutScope. After A and B mount, the list prepends C while A and B keep the same props and skip rendering. The registry only observes C, so it keeps A and B in their existing slots and appends C. The default reconciliation uses A, B, C even though the JSX order is C, A, B.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: sibling positions inferred only from children that render
- confidence: sure

## Raising overlapping placed panes leaves the old one on top when their depths tie
- where: src/react/Container.tsx:645 (StoreContainer)
- scenario: A custom placed strategy returns two partly overlapping panes at z=0, with B after A. Enable `raise: 'click'` and click the exposed part of A. The store moves A after B, but the retained DOM order and identical CSS depths still paint B over A. The same placed strategy in the presets gets separate CSS layers for tied depths.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: retained DOM order without a paint-order tie breaker
- confidence: sure

## Enter can destroy a replacement pane using an old keyboard confirmation
- where: src/react/AffordanceHandle.tsx:538 (AffordanceHandle.onKeyDown)
- scenario: In a neighbor strip with `overshoot: 'destroy'`, arrow the A/B seam toward B at its minimum until B is armed. Replace B in one synchronous update with a visible pane using the same ID, position and minimum size. The seam has the same key and still reports the same endpoint, so the armed state survives. Enter revalidates the ID and endpoint and destroys the replacement, although the user armed the old pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard confirmation retains an ID without checking pane identity
- confidence: sure

## Independent child updates can reorder an unchanged JSX list
- where: src/react/ParentContext.tsx:58 (useChildRegistry.settleReports)
- scenario: An uncontrolled Zone renders A before B. In one event, an app uses two `flushSync` calls to update local display text passed as children to B's Panel and then A's Panel, without rendering the Zone. Both layout effects report before the registry microtask drains, so the batch is B, A. The registry treats the order of the two separate commits as JSX order and reconciles childOrder to B, A, emitting a reorder even though the declaration never moved.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: report batches mix unrelated React commits
- confidence: sure

## Flow containers reject every drop when a dormant grid requires a cell
- where: src/react/Container.tsx:499 (StoreContainer)
- scenario: Use a store-driven grid with `drop: { cell: true, fit: 'refuse' }`, then set its render hint to flow so CSS arranges the same children. StoreContainer still registers a required cell resolver. In flow the host's cellAt always returns undefined, so every drag is rejected before the CSS insertion hit-test runs. The preset path only registers the cell resolver while it hosts the strategy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: placed-only cell validation runs in flow
- confidence: sure

## A dormant strategy's axis overrides the CSS direction in flow
- where: src/react/Container.tsx:493 (StoreContainer)
- scenario: Switch a horizontal strip with `config.axis: 'x'` to flow and style the Container as a flex column. Drops still use X for insertion and split bands because the declared strip axis precedes CSS axis inference. Dropping above and below a pane should use the column's Y axis, as the preset path does when going from a strip to flow.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strategy axis forwarded while the strategy is dormant
- confidence: sure

## The first flow raise can move absolutely positioned chrome
- where: src/react/Container.tsx:672 (StoreContainer)
- scenario: Render a flow Container with two panes, no automatic raise mode, and a chrome badge positioned absolutely against the Container. Call the documented `store.raise` on the lower pane. Its new rank makes every wrapper switch from static to relative positioning. The badge now takes its coordinates from its own pane instead of the Container and jumps, even though the raise only changes paint order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paint rank conditionally changes containing blocks
- confidence: sure

## A hidden reorder preview can intercept the drop with its own nested Container
- where: src/react/Container.tsx:492 (StoreContainer)
- scenario: In a two-pane horizontal strip, pane A has a nested store-driven Container filling its slot. Drag A past the midpoint of B, so the accepted reorder preview moves A into the right-hand slot under the pointer. The preview makes A transparent and inert but keeps the nested Container registered at its new bounds. The next pointer sample or release hits that deeper target and rejects the drop as cyclic. Dropping there should commit the outer strip's reorder.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: preview concealment leaves descendant drop registrations active
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx
<!-- done: 8 findings, files read: 6 -->
