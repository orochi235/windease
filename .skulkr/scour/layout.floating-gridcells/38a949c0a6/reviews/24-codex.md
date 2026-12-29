## Dragging a corner-snapped float can jump when its sticky pane scrolls
- where: src/layout/floating.ts:790 (reduce)
- scenario: With zero inset and only bottom-left eligible, snap an 80px-tall float to a 50px-tall sticky top row. Layout clamps the resting y from −30 to 0, then sticky rendering adds the row's 100px scroll displacement, so the float shows at y=100. The reducer instead displaces the row first and clamps the corner at y=70. A drag far enough to unsnap starts 30px above the displayed float instead of moving it by the gesture delta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sticky displacement and clamping applied in opposite orders
- confidence: sure

## Promoting a floated survivor saves its temporary strategy size as its original size
- where: src/layout/float-size-record.ts:72 (rebaseFloatSizeRecord)
- scenario: Give a pane an original placement size of 120×90, then float it into a group with the size-writing custom hook exercised in src/tear.test.ts. A sized float followed by an unsized refloat leaves an owned 300×200 placement size and a record saving 120×90. If that pane is the sole survivor when its group is unsplit into the group's recorded floating slot, rebasing treats the survivor's live 300×200 as its original size. Docking the promoted pane restores 300×200 instead of 120×90.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rebasing ignores the survivor's recorded ownership of placement.size
- confidence: sure

## Floating wrappers drop the tiled children's size limits
- where: src/layout/floating.ts:467 (floatingStrategy)
- scenario: Nest a horizontal strip containing two panes with width floors of 120px in another resizable strip. The inner strip supplies a 240px minimum to the outer strip. Wrap the inner strip with floatingStrategy to add an overlay and the same two tiled panes lose that derived minimum. The outer seam can now shrink their shared container below 240px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wrapper omits the inner limits query
- confidence: sure

## Forwarding changes an omitted acceptance context into an empty object
- where: src/layout/forward.ts:367 (forwardInner)
- scenario: A custom strategy accepts a context-free capacity query and requires a source ID when a drop context is supplied. A caller using the declared two-argument canAccept(items, options) form gets true on the inner strategy and false when it is wrapped by floatingStrategy. Forwarding manufactures an empty context with no source ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: optional hook context is always materialized
- confidence: sure

## Mirrored resize handles keep directional cursors pointing toward the original edge
- where: src/layout/frame-fields.ts:271 (affordanceHandlers)
- scenario: A custom icon-layer strategy emits an east-edge handle with the valid CSS cursor e-resize. Under desktop iconFrom: 'top-right', mirroring draws the handle on the west edge, but its pointer still shows e-resize. The same mismatch occurs for n-resize under a vertical mirror.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor mapping covers only bidirectional diagonal keywords
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 5 findings, files read: 5 -->
