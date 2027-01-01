## A declarative Container drops the CSS order owned by its enclosing preset
- where: src/react/container/declarative.tsx:93 (DeclarativeStoreContainer)
- scenario: Put a flex Container with children inside a flow Zone for the same ID and give the Zone a custom sort that reverses two Panels. The Zone reverses the store order, but the inner Container computes flow order without the Zone's sort and replaces its layout scope. With no per-panel order hint, pin, or reorder/raise config, the Panels receive no CSS order and remain in JSX order.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: same-node scope drops inherited flow order
- confidence: sure

## A standalone declarative Container cannot receive drops into its own box
- where: src/react/container/declarative.tsx:57 (DeclarativeStoreContainer)
- scenario: Under DragProvider, render a registered flow parent with config.reorder enabled using a standalone Container with JSX Panels. The preset shells start a drag, but the Container never registers its box as a drop target. Dragging a Panel beside its sibling therefore cannot reorder them, even though the Container preserves user arrangement in the store and applies it through CSS order.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: missing drop target on standalone declarative host
- confidence: sure

## A same-node declarative wrapper hides its panes from the enclosing preset's drop resolver
- where: src/react/container/declarative.tsx:50 (declarativeBox)
- scenario: Put a declarative Container inside a flow Zone with the same ID, and enable split-on-drop on the Zone. The Zone remains the registered target, but the inner Container starts a new DOM container root. The target's child collector rejects Panels behind that boundary, so hovering over a pane edge cannot resolve a split onto it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extra drop-discovery boundary inside a shared host
- confidence: sure

## A flow split shade paints behind a pane drawn by the overlay
- where: src/react/container/store.tsx:497 (StoreContainer)
- scenario: Use a store-driven flow Container without chrome and return its marked panes from overlay. Give the panes an opaque background and position them relatively. A valid split hover draws the shade at the target pane's z-index, but before the overlay's pane in DOM order, so the pane covers the shade. The same split is visibly shaded when the Container owns the pane wrapper or uses placed layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback flow shade precedes overlay
- confidence: sure

## Flow split hit-testing can select a boxless pane whose shade has zero area
- where: src/react/container/flow.tsx:40 (FlowSplitPreview)
- scenario: In a store-driven flow Container, render an overlay pane as a marked display: contents wrapper around a visible card. The drop resolver uses the bounds of the rendered contents and can accept a split over the card. The preview measures the wrapper's own zero-size client rect, so there is no visible shade over the half the split targets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview and hit-test use different pane boxes
- confidence: sure

## A placed split shade ignores the overlay pane's actual paint layer
- where: src/react/container/store.tsx:666 (StoreContainer)
- scenario: Draw the panes through overlay in a placed Container and give a pane an opaque background and z-index 5 while its strategy placement has z 0. With splitPreview="element", the resolver accepts a split onto that pane but the shade paints at depth 0 and disappears behind it. The shade should paint over the marked pane it depicts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay shade depth comes from the strategy instead of the pane
- confidence: sure

## Files read

src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx

<!-- done: 6 findings, files read: 5 -->
