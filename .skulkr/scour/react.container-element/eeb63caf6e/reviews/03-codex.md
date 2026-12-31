## A matching ParentScope keeps a declarative Container from collecting its children
- where: src/react/container/declarative.tsx:70 (DeclarativeStoreContainer)
- scenario: Wrap a declarative Container in the exported ParentScope for its parentId and pass a sort that reverses two Panel children. The matching context ID makes the Container assume that a preset already owns its children. ParentScope alone supplies no child registry, so sibling reconciliation is disabled and the sort never runs.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx
- size: function
- cause: matching parent ID treated as proof of registry ownership
- confidence: sure

## A flow split preview can paint behind the pane it shades
- where: src/react/container/store.tsx:497 (StoreContainer)
- scenario: Use a flow Container with splitOnDrop and an overlay that supplies the data-node panes without chrome. Give a pane an opaque background and position: relative. When a drag resolves to a split on it, FlowSplitPreview uses the pane's layer, but its shade is mounted before the overlay and the pane covers it. The shade should paint over the target as it does for chrome panes and placed overlays.
- evidence: read
- severity: medium
- size: line
- cause: flow fallback inserts the shade before overlay panes
- confidence: sure

## A boxless flow pane can accept a split with an invisible preview
- where: src/react/container/flow.tsx:40 (FlowSplitPreview)
- scenario: Have a flow Container overlay mark a pane with data-node on a display: contents wrapper around a visible card. The drop resolver uses the bounds around the card and accepts a split over it. The preview measures the wrapper's empty bounding box and draws a zero-size shade, although the same pane has usable bounds for the hit-test.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: split preview uses the marker's box instead of its rendered bounds
- confidence: sure

## A nested declarative Container loses its Zone's CSS sort order
- where: src/react/container/declarative.tsx:93 (DeclarativeStoreContainer)
- scenario: Give a flow Zone a custom sort that reverses two panels, and declare the panels inside a same-ID Container styled display: flex. The Zone reverses childOrder and publishes a flowOrder map, but the inner Container replaces the scope with its own. With no local sort, pins, ranks or reorder config, it publishes no flowOrder, so the visible order stays in JSX order while the store order is reversed.
- evidence: read
- severity: medium
- size: function
- cause: delegated sort's flow order is dropped when replacing the layout scope
- confidence: sure

## A same-ID declarative Container hides its panes from the enclosing Zone's drop resolver
- where: src/react/container/declarative.tsx:50 (declarativeBox)
- scenario: Enable acceptsDrops and splitOnDrop on a flow Zone and declare its panels inside a same-ID declarative Container. The inner div introduces a new data-node-container-root, so the Zone's childElementsForContainer scan rejects the pane markers inside it. The inner Container registers no replacement drop target. Hovering a panel edge therefore cannot resolve a split on that panel.
- evidence: read
- severity: medium
- size: function
- cause: nested host creates a separate DOM boundary for the same container ID
- confidence: sure

## Files read

src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx

<!-- done: 5 findings, files read: 5 -->
