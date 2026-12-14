## A measured floating panel cannot be dropped into a floating grid without a preferred size
- where: src/layout/floating.ts:470 (floatingStrategy.canAccept)
- scenario: Render a floating panel with content sizing and no preferredSize, then drag it from one parent into another using floatingStrategy(gridStrategy). The source host can lay it out using its measured natural size, but prospectiveItems in src/dnd/DragEngine/accept/prospective.ts projects from store nodes without host measurements. The destination tests that incomplete record as if it were a layout input and rejects the valid drop before its own host can measure the panel.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts if propagating measurements
- size: function
- cause: acceptance requires a measurement absent from prospective items
- confidence: sure

## A floating panel dragged off a scrolled sticky zone fills the wrong row
- where: src/layout/floating.ts:252 (dragFill)
- scenario: Use fill snapping over a scrolling grid with 50px rows and a sticky first row. At scroll y=100 the first row occupies content coordinates 100–150 on screen. Drag a float filling that row down to content y=160, over the ordinary row at y=150–200. The sticky handle dispatcher in src/react/affordances.tsx subtracts the source row's 100px displacement, so paneAt receives y=60 and fills the offscreen row at y=50–100 instead of the row under the pointer.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/container-host/strategy-calls.ts, src/layout-types.ts
- size: design
- cause: pointer hit testing uses source-handle coordinates against all unscrolled panes
- confidence: sure

## Switching to fill snapping leaves old corner anchors active
- where: src/layout/floating.ts:198 (rectOf)
- scenario: Snap a panel to the bottom-right of a board in corner mode, update the board config to snap: 'fill', then resize the board. The saved corner still controls the panel, so it moves with the bottom-right corner without ever being assigned to a fill pane. Fill mode is documented as replacing corner snapping and should use the free coordinates for an item without a fill target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fill mode gates pane fill but still resolves saved corner anchors
- confidence: sure

## A forwarded fast preview gets the already-reordered children as its current order
- where: src/layout/forward.ts:331 (forwardPreview)
- scenario: Wrap a custom strategy in warp and preview moving A from index 0 to index 2 in [A, B, C]. A fast hook that compares the source's current index with insertIndex to detect a no-op sees [B, C, A] and index 2, so it takes its no-op path for a real move. The same hook used directly sees the current [A, B, C] and index 2, as the LayoutStrategy.getDropPreview contract specifies.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/floating.ts, src/layout/page.ts, src/layout/desktop/layout.ts if threading the current items through composition
- size: design
- cause: preview composition moves incumbent source before forwarding the fast hook
- confidence: sure

## Files read

The frozen commit lacks the listed paths `src/layout/grid-cells.ts`, `src/layout/grid-drop.ts`, and `src/layout/grid-reach.ts`.

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts

<!-- done: 4 findings, files read: 3 -->
