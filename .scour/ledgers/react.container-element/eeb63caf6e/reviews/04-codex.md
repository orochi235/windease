## A declarative Container drops its enclosing preset's flow order
- where: src/react/container/declarative.tsx:93 (DeclarativeStoreContainer)
- scenario: Put a flex Container inside a flow Zone for the same ID and give the Zone a sort callback that reverses two Panels. The Zone reconciles childOrder to B,A, but the Container replaces the Zone's layout scope and does not activate flowOrder for the Zone's sort. The Panels still draw in JSX order A,B, although the store says B,A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent-owned flow order omitted from replacement layout scope
- confidence: sure

## A nested declarative Container hides its panes from the preset's drop hit-test
- where: src/react/container/declarative.tsx:50 (declarativeBox)
- scenario: Put two Panels inside a declarative Container for the same ID as an enclosing flow Zone with acceptsDrops and config.reorder enabled. The inner box starts a new data-node-container-root. The Zone registers the drop target, but its pane harvest rejects markers behind that root, so dragging over either Panel resolves as if the Zone had no drawn panes. The Zone should be able to resolve drops against the children it owns.
- evidence: read
- severity: medium
- fix: src/react/container/declarative.tsx, src/dnd/insertionIndex.ts
- size: function
- cause: redundant pane-harvest boundary for a shared container ID
- confidence: sure

## A placement preview can remove an overlay pane from the baseline drop hit-test
- where: src/react/container/store.tsx:246 (readRenderedBaseLayout)
- scenario: Render a capacity-limited grid through an overlay that emits one data-node element per placement, with acceptPolicy allowing the incoming item and no drop.fit refusal. An insertion preview can push a previously drawn pane out of capacity, so the overlay removes its element. The next pointer sample reads the pre-preview layout, but filters out that pane using the current preview's DOM markers. The hit-test loses the pane's original rectangle and can resolve a different insertion seam with the pointer still over the same original pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview DOM markers filter pre-preview placements
- confidence: likely

## Files read

src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx

<!-- done: 3 findings, files read: 5 -->
