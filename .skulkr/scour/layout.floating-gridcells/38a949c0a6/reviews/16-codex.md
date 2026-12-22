## Floating drops the hover point when asking which tiled children are shown
- where: src/layout/floating.ts:578 (shownChildren)
- scenario: Wrap a pager in floating and give the pager a pointer-sensitive inner strategy. At a hover point where the inner strategy makes room for one more tile on the current page, floating passes that point down for layout but drops it from the visibility query. Focus filters that drawn tile out using the pointer-free result.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing pointer forwarding
- confidence: sure

## A direct preview of a floating arrival reserves a tile
- where: src/layout/floating.ts:466 (compose)
- scenario: Call floatingStrategy(gridStrategy).layout with resident items and a preview.insertItem for a new child marked floating. The arrival is absent from items, so floating forwards the preview to grid, which inserts it as a tile and shifts the residents. With the same child already spliced into items, the preview treats it as floating.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview classification only inspects resident items
- confidence: sure

## Corner snapping ignores where a scrolled sticky pane is painted
- where: src/layout/floating.ts:675 (reduce)
- scenario: In a scrolling grid, pin a heading row with placement.sticky set to 'y'. Scroll it down from its layout origin, then drag an ordinary floating panel next to its displayed corner with snapToPanes enabled. The drag compares against the heading's unscrolled corner and can miss the snap. Conversely, a hit against that unscrolled corner can attach the panel to the heading and jump it to the sticky position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner hit testing uses unscrolled pane geometry
- confidence: sure

## Fill snapping changes the size of resize-locked children
- where: src/layout/floating.ts:328 (dragFill)
- scenario: Give a freely movable 160×100 floater lock.resize and drag its move handle over a 400×300 tiled pane under snap: 'fill'. The reducer sets fill and rectOf draws it at 400×300 despite the resize lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill assignment skips resize permission
- confidence: sure

## Mirrored grid span drags start from the reflected span
- where: src/layout/frame-fields.ts:324 (payloadHandlers.press)
- scenario: Put a resizable one-column icon grid with two icons and auto rows inside a desktop mirrored from the bottom. Press the second icon's resize handle when it occupies one row and can grow. Its reflected bounds report the maximum span and the pointer adapter captures it as press.snap.value. The inward transform maps the pointer coordinates but leaves that reflected value in place. The first small motion can jump to the maximum span instead of holding the initial one-row span.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: captured snap value stays in the outer bounds frame
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 5 findings, files read: 5 -->
