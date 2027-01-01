## A nested declarative Container discards its Zone's explicit flow sort
- where: src/react/container/declarative.tsx:93 (DeclarativeStoreContainer)
- scenario: A flow Zone sets a custom sort that reverses two unpinned Panels and wraps them in a same-ID declarative Container with a flex row. The Zone reconciles the store to B,A, but the inner LayoutScope supplies no flowOrder because the inner Container has no sort, pins, ranks, or reorder config. The flex row shows A,B while the store says B,A.
- evidence: read
- severity: medium
- fix: src/react/container/declarative.tsx
- size: function
- cause: nested scope replaces the ordering provided by the preset
- confidence: sure

## A flow split shade has zero area on a boxless pane
- where: src/react/container/flow.tsx:40 (FlowSplitPreview)
- scenario: A store-driven CSS-flow Container renders its pane wrappers as display: contents so the chrome participates directly in a flex layout. The drop-intent hit-test uses the pane's rendered content bounds and accepts a split, but the preview measures the boxless wrapper itself and draws a zero-sized shade over a pane with visible content.
- evidence: read
- severity: medium
- fix: src/react/container/flow.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: preview measures a different box from the hit-test
- confidence: sure

## A declarative Container hides its panes from the enclosing Zone's drop target
- where: src/react/container/declarative.tsx:50 (declarativeBox)
- scenario: A flow Zone with acceptsDrops and splitOnDrop wraps its Panels in a declarative Container for the same node. Drag an outside pane over the edge of a visible Panel. The Zone owns the drop target, but its pane collector skips the Panels because their parent is a separate data-node-container-root. It resolves an insertion without seeing any pane edges, so the requested split is unavailable.
- evidence: read
- severity: medium
- fix: src/react/container/declarative.tsx, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: same-node wrapper creates a separate DOM boundary without hosting its own drop target
- confidence: sure

## The flow split shade renders behind the pane it previews in an overlay
- where: src/react/container/store.tsx:497 (StoreContainer)
- scenario: Configure a CSS-flow Container with splitPreview="element" and draw an opaque, relatively positioned data-node pane with z-index: 0 through overlay. Hover at the edge to get an accepted split. The shade uses the pane's z-index but renders before the overlay, so the pane paints over the shade and the split has no visible indicator.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx, src/react/container/flow.tsx
- size: design
- cause: overlay panes cannot carry the shade in their sibling paint order
- confidence: sure

## Files read

src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx

<!-- done: 4 findings, files read: 5 -->
