## Floating suppresses same-container reorder previews supplied to the strategy
- where: src/layout/floating.ts:512 (compose)
- scenario: Call the public layout strategy with an existing row and a reorder preview moving a floating child from the front to the end. The floating row stays in its original order and paints the child at its old depth, while the preview reports success. For a tiled child, the wrapper similarly replaces the requested destination with the child's current filtered index before forwarding. Both should show the order requested by the preview. A host that has already settled the row can continue to use that settled order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resident previews treated as already reordered
- confidence: sure

## Corner dragging can start behind the displayed position of a sticky float
- where: src/layout/floating.ts:790 (reduce)
- scenario: In a 320 px viewport with 360 px of grid content, snap a 330 px-wide float to the top-left corner of a sticky cell at (0, 60), with inset 0 and threshold 8. After scrolling right by 40 px, layout draws the float at x=40. A 16 px drag left should detach it at x=24. The reducer clamps the shifted anchor to x=30 first and then applies the delta, so the float detaches at x=14 and jumps ahead of the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applying content clamping after the sticky translation in reduce and before it in layout
- confidence: sure

## Forwarded land hooks receive a Store that the public floatNode helper rejects
- where: src/layout/forward.ts:146 (forwardConfig)
- scenario: A custom strategy's land hook uses its Store argument to float an existing pane into a separate desktop, such as moving an inspector aside when a new pane arrives. The hook works when registered directly. Wrap it in floatingStrategy or pageStrategy and the same call passes a proxy to floatNode. The proxy is absent from the store core's WeakMap, so floatNode throws Expected a Store and the hook's changes are rolled back.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: design
- cause: config-scoping proxy changes Store identity
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts
<!-- done: 3 findings, files read: 5 -->
