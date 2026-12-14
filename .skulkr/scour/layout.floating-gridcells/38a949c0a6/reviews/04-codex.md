## Compact grids let an unpinned explicit cell consume the last slot ahead of a pin
- where: src/layout/grid-cells.ts:84 (reserveCells)
- scenario: Set cols: 2, maxItems: 1 and compact: 'up'. Put a pinned pane at cell (1,1) and an unpinned pane at (0,0). The compact pass sorts by cell coordinates and fills the sole slot with the unpinned pane. The pinned pane should win the capacity decision, then compact into row zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gravity order doubles as admission priority
- confidence: sure

## A flow pin can leave a capacity slot empty when its span cannot fit
- where: src/layout/grid-cells.ts:95 (reserveCells)
- scenario: Use rows: 2, maxItems: 2 and cell: { w: 100 } in a 200px-wide viewport. Add two explicit one-cell panes at (0,0) and (1,1), then a pinned flowing pane spanning 2×2. The first explicit pane is reserved and the second skipped to leave a slot for the pin. The pin cannot fit around the first pane, and the skipped explicit pane is never reconsidered, leaving only one pane on a grid that can show both explicit panes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity reserved for an unsuccessful pin is never reclaimed
- confidence: sure

## Shrinking a span by one cell can evict a sibling even when the resize handle promises it fits
- where: src/layout/grid-reach.ts:202 (spanReacher, reachOn)
- scenario: In a resizable grid with cols: 4 and maxRows: 2, reserve (1,0) and a two-column block at (2,1). The first flowing pane spans two columns and lands at (2,0). The next spans two rows and lands at (0,0). Shrink the first flowing pane to one column with the resize handle. It moves to (0,0), and the two-row pane becomes unplaced. The fast reach reports a ceiling and dispatch permits any value below it, although reaching a smaller span can move the pane into a different slot.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: design
- cause: a nonmonotone set of legal spans is represented as a continuous range
- confidence: sure

## A rejected drop through an assigned page wrapper leaves a ghost-only page
- where: src/layout/forward.ts:324 (forwardPreview)
- scenario: Use pageStrategy(gridStrategy) in assigned mode on page zero, with bar: 20, one incumbent and inner maxItems: 1. Preview a newcomer carrying placement.page: 3 from another container. The wrapper splices it into the draft, so pagination creates four pages and moves the newcomer onto page zero. Grid's fast path rejects it and removes it from grid placements, but the wrapper still returns the extra page controls and the newcomer's page channel. A rejected preview should show the incumbent page result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rejection only restores the inner input after the wrapper has projected its own output
- confidence: sure

## Nested config writes in one forwarded dispatch erase earlier writes
- where: src/layout/forward.ts:183 (forwardInner, dispatchAffordance)
- scenario: An inner strategy with one handle that updates two independent config keys in two updateContainerConfig calls works by itself. Wrap it in floatingStrategy with config.inner. Both writes merge into the same old inner config passed into the event, so the second write reinstates the old value of the first key. Both updates should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested merge patches use the dispatch-time config snapshot
- confidence: sure

## Forwarded landing hooks receive IDs of children the wrapper keeps out of the inner layout
- where: src/layout/forward.ts:225 (forwardInner, land)
- scenario: Wrap an assigned pageStrategy in floatingStrategy and move an item marked floating into it. The floating wrapper never hands it to the page layout, but pageStrategy.land still writes the currently shown page into the item's placement, replacing any page it carried. The landing hook should only receive arrivals that enter the strategy it serves.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: item filtering leaves the separate arrivals list untouched
- confidence: sure

## The forwarded layout pointer remains in the outer coordinate system
- where: src/layout/forward.ts:121 (forwardInner, event)
- scenario: Wrap floatingStrategy around a pointer-sensitive inner layout, then wrap floating in pageStrategy with a 40px top bar. Layout sends a pointer at y=90 to floating as y=50. When the floating item is dragged, forwarding adjusts payload.point but leaves layoutPointer at y=90. Floating uses that value to recompute the pane geometry and can snap to a pane different from the one it just rendered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event translation omits the separate pointer used for layout
- confidence: sure

## A sized floating arrival can be drawn in a preview that reports it was never placed
- where: src/layout/floating.ts:351 (floatingStrategy, compose)
- scenario: Preview a cross-container drop of a panel with floating: true and a preferred size onto floatingStrategy(gridStrategy). The panel is spliced into the floating layer and gets its rect and affordance. The wrapper strips preview from the tiled layout and never sets isPreview for its own placement, so the host sees accepted: false and omits the arriving panel's preview slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the tiled strategy can acknowledge the preview
- confidence: sure

## A keyboard nudge can move a filled panel into the pane opposite the nudge
- where: src/layout/floating.ts:238 (dragFill)
- scenario: In a 400px container with two 200px tiled panes, drag a 100px floating panel into the right pane with the pointer at x=201 and grabRatio.x=0.9. Its saved free center is x=161 but its shown center is x=300. A small Right arrow nudge hit-tests starting at the saved center and fills the left pane. Keyboard movement should resolve the destination from the panel's displayed position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard pane lookup uses the hidden free rect
- confidence: sure

## A new floating panel named toString gets invalid coordinates on its first drag
- where: src/layout/floating.ts:457 (floatingStrategy, reduce)
- scenario: Move any floating panel to persist the container state, then add a sized panel with the valid ID asNodeId('toString'). There is no own state entry for it, but reading the record returns Object.prototype.toString, bypassing the seed. A first drag adds the delta to missing x/y and writes NaN, leaving the panel without usable coordinates. New arrivals should start from the configured default anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: string-keyed state lookup accepts inherited properties
- confidence: sure

## Floating layout omits overflow from oversized panels
- where: src/layout/floating.ts:402 (floatingStrategy, compose)
- scenario: Lay out a standalone floating panel with preferred size 600×200 in a 400×300 viewport. It starts at x=0 and extends 200px past the right edge, but the result has no overflow. A caller consuming LayoutResult.overflow should receive the extent of the placed content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wrapper returns only the tiled layer's overflow
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 11 findings, files read: 6 -->
