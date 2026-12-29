## A split shade can paint beneath a control that is below the incoming pane
- where: src/react/presets/shell/SplitPreview.tsx:92 (presetPlacedPaint)
- scenario: A custom strategy places the split target at depth 3, previews an incoming pane from another Zone at depth 2.4, and emits an overlapping control at depth 2.1. The destination has no renderer for the incoming pane. Since rounded layer 2 has a control but no drawn panes, paneDepth returns the first CSS slot of that layer, which is already the control's slot. The affordance layer renders later and paints the control above the shade, although the preview pane's depth is higher.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shade depth lookup ignores controls when locating its slot
- confidence: sure

## A zoomed-out CSS-flow Zone leaves its full unscaled extent in a scroller
- where: src/react/presets/zone/ZoneShell.tsx:91 (ZoneShell)
- scenario: Render a flow Zone with a 1,000px-tall design, `view={{ x: 0, y: 0, scale: 0.5 }}`, and `scrollRef` pointing to its 600px-tall scrolling wrapper. The content draws 500px tall, but its unscaled CSS box still gives the wrapper 400px of blank scrolling. The README's pan-and-zoom contract calls for the drawn box to determine the footprint under a scale below 1. This branch excludes flow outright and passes the inactive layout's view to the footprint hook.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoomed footprint is gated on strategy layout
- confidence: sure

## A Zone mounted with an arrange lock drops its initial strategy state
- where: src/react/presets/zone/Zone.tsx:141 (Zone)
- scenario: Mount a paged Zone with `state={{ page: 1 }}` and `lock={{ arrange: true }}` to show a nondefault page from the outset. The factory installs the lock and config but leaves state unset. The ensuing state reconciliation sees the lock and skips, so the first page is shown until an unlock. There is no existing arrangement to protect during creation, and the initial page and lock should take effect together.
- evidence: read
- severity: medium
- fix: src/constructors.ts
- size: function
- cause: initial strategy state goes through locked reconciliation
- confidence: sure

## An explicit Zone sort fails to restore its order after an ordinary reorder
- where: src/react/presets/sibling-order.ts:79 (useSiblingOrder)
- scenario: Give a Zone `reorder: true` and a stable `sort={defaultChildSort}` to keep two declared panes in JSX order, then drag the second before the first. The drop changes childOrder, but both panes are unpinned and their registry entries are unchanged, so the cache returns early on the ensuing render. The drag order persists despite the explicit sort replacing the Zone's implicit preserveStoreOrder. The cache also skips callbacks that rely on the documented currentChildIds argument when only that argument changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sort cache treats all child order changes like paint-only raises
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 7 -->
