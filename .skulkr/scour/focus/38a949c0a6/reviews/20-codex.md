## Move announcements count panes that geometry excludes
- where: src/focus/announcer.ts:97 (bindAnnouncer)
- scenario: Bind with a GeometrySource for a CSS-flow destination whose children are Notes and a lifecycle-visible pane measured at zero width. Move the focused Editor there. Even if the host supplies current destination geometry before the deferred announcement, it says "position 3 of 3" because it counts the zero-width sibling. The equivalent reorder filters by geometry. The move should say "position 2 of 2" when that geometry is available.
- evidence: read
- severity: medium
- size: function
- cause: move path ignores supplied geometry
- confidence: sure

## Batch moves can invent a focused pane's previous grid position
- where: src/focus/announcer.ts:124 (bindAnnouncer)
- scenario: In a two-column grid capped at one row, put children in order A, B, Editor and give the focused Editor an explicit cell at column 1. Call moveNodes([Editor], grid, 1). Before the move, Editor reserves column 1 and B is withheld. After the move, the cell is cleared and Editor occupies the same column in the same visible order. The announcer projects the old order using the cleared cell, concludes Editor was withheld, and announces a move. The equivalent reorderInParent call saves the old placement and stays silent.
- evidence: read
- severity: low
- fix: src/store/move/move-nodes.ts, src/store/events.ts, src/focus/announcer.ts
- size: function
- cause: batch reorder events lose previous placements
- confidence: sure

## Closing the last pane in an auto-pruned group can miss the pane revealed by the removal
- where: src/focus/successor.ts:137 (chooseSuccessor)
- scenario: A root strip with maxItems: 1 has an autoPrune group first and a focusable Logs pane second. The group contains only the focused Editor. Unregister Editor. The successor search omits Editor but still counts its group against the root's capacity, so it returns null and the announcer says nothing is left. The store then prunes the group and Logs appears without focus.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts, src/focus/strategy-visibility.ts, src/store/focus/succession.ts
- size: design
- cause: departure projection omits automatic group removal
- confidence: sure

## Succession can focus a pane withheld by a wrapped layout
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: Attach a measured ContainerHost using floatingStrategy(pageStrategy(gridStrategy)) with assigned pages and three tiled panes in order Editor (page 0), Logs (page 1), Search (page 0). Hide the focused Editor on page 0. The floating wrapper provides no shownChildren query, so the successor check accepts Logs before Search. Logs has no placement on page 0 and Search is the visible successor.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts, src/focus/strategy-visibility.ts, src/layout/floating.ts
- size: design
- cause: unknown projected visibility is treated as eligibility
- confidence: sure

## Reorders can announce a visible position inside a withheld subtree
- where: src/focus/announcer.ts:123 (bindAnnouncer)
- scenario: A non-DOM host binds the announcer without geometry. Focus Editor inside one tab of a stack and switch activeId to the other tab without changing model focus. Reorder Editor within its own tab's nested strip. The announcer reports Editor's visible ordinal from the strip even though the outer stack withholds the entire tab. No visible position changed.
- evidence: read
- severity: low
- size: function
- cause: reorder visibility checks stop at the immediate parent
- confidence: sure

## Strategy navigation never receives measured natural sizes
- where: src/focus/resolve.ts:111 (builtinResolve)
- scenario: A custom strategy lays out content-sized cards using LayoutItem.natural and implements navigate to follow those same rows. After ContainerHost measures the cards, layout uses their measured widths but navigate always receives items with natural absent and falls back to unmeasured widths. The same arrow can select a different row than the strategy laid out.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts, src/focus/strategy-visibility.ts
- size: function
- cause: navigation projection supplies no natural-size map
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 7 -->
