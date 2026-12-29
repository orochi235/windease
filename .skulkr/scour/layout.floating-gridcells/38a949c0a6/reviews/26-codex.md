## A corner drag drops the size retained by a resize-locked float
- where: src/layout/floating.ts:817 (floatingStrategy.reduce)
- scenario: Fill a zone with a small float, set its resize lock, and move it so the larger size is retained as detachedSize. Switch snapping to corner mode and drag again. The first corner drag uses the retained size for clamping and snapping but replaces the placement without detachedSize, so the window shrinks and its painted position can differ from the drag calculation.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: line
- cause: corner drag discards retained size
- confidence: sure

## Floating drag geometry loses the inner layout's hidden slots
- where: src/layout/floating.ts:747 (floatingStrategy.reduce)
- scenario: Wrap a headless layout strategy that uses the documented hidden slots to reserve a 24 px reveal rail and place its visible tiles below it. Enable fill snapping and hide a child. A float dragged over the reveal rail can snap to a tile because the drag calls the inner layout without the hidden slots, while the rendered layout includes them.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts, src/layout/forward.ts
- size: design
- cause: drag layout drops hidden inputs
- confidence: sure

## Keyboard movement cannot detach a float from a zone that fills the viewport
- where: src/layout/floating.ts:351 (dragFill)
- scenario: Use fill snapping over a single grid tile that fills the viewport. After filling it, press an arrow repeatedly to move out of the zone. The keyboard hit point is clamped inside the tile before hit-testing, so every press keeps the float bound. A pointer can leave the same zone and restore the free size. The keyboard hit-test needs to admit leaving the zone before the free rectangle is clamped.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: keyboard hit point is clamped before pane selection
- confidence: sure

## A flowed pager can dispatch an affordance with a different page's children
- where: src/layout/forward.ts:295 (forwardInner.dispatchAffordance)
- scenario: Wrap a pointer-aware strategy in a flowed pager. Let it show one pane per page by default and two per page while the host supplies a layout pointer. On the second page the layout can draw the control for C, while forwarded dispatch passes B as the only child. The pager's layout uses the pointer when selecting the page, but the forwarded item-selection call omits it even though the host includes it on the event. The same omission affects reduce.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts
- size: design
- cause: forwarded item selection loses the layout pointer
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 4 findings, files read: 5 -->
