## Shift+Arrow bypasses controlled child order
- where: src/move.ts:109 (applyMove)
- scenario: Render a container with onChildOrderChange and a focused pane beside another pane. Shift+Arrow writes the new order directly through reorderInParent and never calls the owner. A pointer reorder hands the proposed order to the owner and leaves the store alone. Cross-parent Shift+Arrow also commits directly when either parent is controlled.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/dnd/controlledOrder.ts
- size: design
- cause: keyboard commit bypasses the controlled-order gesture path
- confidence: sure

## Pixel ratio observation reads browser globals from core
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser host subscribes to pixel ratio changes through the core export. The implementation reads window.devicePixelRatio and registers a MediaQueryList listener from a core module. The subscription should live in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio-dom.ts
- size: function
- cause: browser observation lives outside the DOM adapter boundary
- confidence: sure

## Removing a declared track bag erases live sizes on the other axis
- where: src/reconcile.ts:137 (configPatch)
- scenario: Declare grid config tracks with rows [80], then use updateContainerConfig to add host-managed cols [120, 80] alongside those rows. Remove tracks from the declaration. Reconciliation deletes the whole bag, losing the column widths the host wrote. Only the declared rows should be removed, just as live column widths are kept when the declared rows change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested diff applies only while the outer key is still declared
- confidence: sure

## A Date used as the strategy config is treated as a merge-patch record
- where: src/same-config.ts:5 (isRecord)
- scenario: A custom strategy stores a Date as its entire container config, using the store's unknown config input. Updating that date from Monday to Tuesday merges two Dates as enumerable records and stores {}, so the strategy loses the date. The Date value comparison already handles nested dates, and a non-record config should be replaced as a value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: record guard includes Date objects
- confidence: sure

## A fast drop preview cannot lay out handles for hidden children
- where: src/layout-types.ts:671 (LayoutStrategy.getDropPreview)
- scenario: A strategy uses the hidden input to draw a reveal handle and provides its own fast preview. When a host displays a drop preview, the fast hook receives only visible children and cannot identify the hidden child or its slot, so it cannot preserve the reveal handle without giving up the fast path. The regular layout preview receives hidden children and can keep the same handle.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts, src/layout/forward.ts
- size: design
- cause: preview input omits the layout's hidden children
- confidence: sure

## Keyboard transfer acceptance omits the dragged pane's measured size
- where: src/move.ts:88 (resolveMove)
- scenario: Give a pane content sizing and register a destination acceptPolicy that refuses panes wider than 200px using the incoming item's natural width when available. With a registered source measurement of 300px, a pointer drop is refused. Shift+Arrow passes only the store and strategy lookup to checkReparentPolicy, so the same policy sees no natural size and admits the pane. The commit recheck omits the reader too.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/dnd/DragController.ts
- size: function
- cause: keyboard acceptance does not forward the source measurement reader
- confidence: sure

## A stateful strategy can receive undefined where its type promises state
- where: src/layout-types.ts:524 (LayoutStrategy)
- scenario: Register a custom LayoutStrategy<{ selected: string }> whose layout reads state.selected and that leaves optional initialState out. Mount an ordinary container for that strategy without state. ContainerHost supplies undefined on its first layout and the strategy throws despite following the layout signature. The host and strategy types should agree on how an unseeded strategy receives its first state.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts, src/container-host/state.ts
- size: design
- cause: optional initializer paired with required state
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 7 findings, files read: 12 -->
