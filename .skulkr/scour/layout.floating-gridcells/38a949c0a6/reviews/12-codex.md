## Fill snapping misses sticky panes when the dragged window is free
- where: src/layout/floating.ts:252 (dragFill)
- scenario: Wrap a scrolling grid with a sticky header row in floating with snap: 'fill'. Scroll 100px so the first 50px row is displayed over layout y=100–150, then drag a free window over the displayed header at y=120. The free window's handle supplies no sticky offset, and dragFill only shifts the pane the window already fills. The hit test selects an underlying row or no pane instead of the displayed header. The same problem affects dragging from one pane to a different sticky pane.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts
- size: design
- cause: hit testing mixes displayed coordinates with unscrolled target rectangles
- confidence: sure

## A zero natural measurement hides a float with a usable preferred size
- where: src/layout/floating.ts:151 (sizeOf)
- scenario: Give a content-measured floating panel preferredSize: { w: 160, h: 100 } and content with a zero measured height, such as an empty panel awaiting its contents. Once the measurement arrives, sizeOf chooses it over the preferred size, and layout withholds the panel and its handle. A missing or unusable measurement should let the preferred size supply the extent.
- evidence: read
- severity: medium
- size: function
- cause: size precedence checks presence before usability
- confidence: likely

## Floating panes can leave an underlying grid resize handle on top
- where: src/layout/floating.ts:408 (compose)
- scenario: Wrap a resizable grid whose top row uses sticky: 'y'. Put the first floating panel across a sticky track's resize seam and place the floating panel's own title band away from that seam. The grid pane has z=2, its seam has z=3, and the first float also gets z=3. React renders the affordance layer after the panels at that same z-index, so dragging inside the floating panel over the underlying seam resizes the grid.
- evidence: read
- severity: medium
- size: line
- cause: floating depth accounts only for inner placements
- confidence: sure

## Fast preview replaces valid null strategy state with initial state
- where: src/layout/forward.ts:353 (forwardPreview)
- scenario: Wrap a custom strategy in Warp with initialState returning an object and null representing a saved reset state. Its normal layout receives and honors the stored null. Start a drop preview and the forwarding helper replaces null with the initial object, so both the draft and any rejected-drop baseline are calculated in the wrong state.
- evidence: read
- severity: medium
- size: line
- cause: nullish fallback treats a valid state as absent
- confidence: sure

## An inner strategy cannot delegate a wrapped fast preview back to the host
- where: src/layout/forward.ts:387 (forwardPreview)
- scenario: Wrap a custom order-based layout in Warp. Implement getDropPreview to return null for same-parent reorders as allowed by the hook contract, and let layout produce rectangles from the supplied item order without an explicit isPreview flag. Moving a pane to a different index produces a reordered draft, but the forwarder returns it with accepted: false. On the canonical host path the changed geometry is recognized as a preview and the source is rendered as the ghost.
- evidence: read
- severity: medium
- size: function
- cause: the wrapper consumes the null fallback and skips the host's preview inference
- confidence: sure

## Fill mode ignores the documented default anchor for newly placed floaters
- where: src/layout/floating.ts:201 (rectOf)
- scenario: Mark a 100×80 panel floating in a 400×300 container configured with snap: 'fill' and defaultAnchor: 'bottom-right'. Before the first drag, seed stores the requested anchor, but rectOf draws the panel at (0, 0) because there is no fill binding. The documented starting corner is bottom-right, inset by 12px, at (288, 208).
- evidence: read
- severity: low
- size: function
- cause: fill mode treats an untouched seed as an established free position
- confidence: sure

## Draft previews leave hidden slots indexed against the old visible order
- where: src/layout/forward.ts:392 (forwardPreview)
- scenario: Wrap a custom strip-like layout in Warp. It draws a marker for each hidden child at the position of the visible child at HiddenItem.before. In child order A, H (hidden), B, insert an incoming visible pane before A. The forwarded layout receives visible order C, A, B and H.before = 1, so H's marker appears before A. The canonical projection and the committed order place H before B.
- evidence: read
- severity: low
- size: function
- cause: preview splicing updates visible items without updating hidden slots
- confidence: sure

## Forwarded affordance dispatch mixes filtered items with outer hidden slots
- where: src/layout/forward.ts:227 (forwardInner)
- scenario: Wrap a strategy with floating and give it tiled children A and B, a floating child between them, and a hidden tiled child immediately before B. The inner layout receives the hidden child's slot remapped to index 1. If its click affordance uses ctx.items[hidden.before] to find the visible successor, the dispatched hook receives [A, B] and the outer index 2, so the successor appears absent even though the rendered affordance sits beside B.
- evidence: read
- severity: low
- fix: src/layout/floating.ts, src/layout/desktop/strategy.ts
- size: function
- cause: dispatch forwards hidden slots without applying the wrapper's item projection
- confidence: sure

## Forwarded arrival hooks write nested strategy config at the top level
- where: src/layout/forward.ts:260 (forwardInner)
- scenario: Put a custom tab layout inside floating with config.inner.activeId set to A. Its land hook selects arriving tab B with store.updateContainerConfig(parentId, { activeId: B }). The hook receives nested options, but writes through the original store, so the next layout still reads A from config.inner.activeId. The same config update through a forwarded affordance is correctly routed into config.inner.
- evidence: read
- severity: low
- size: function
- cause: config writes are translated for dispatch only
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts

<!-- done: 9 findings, files read: 4 -->
