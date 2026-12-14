## Automatic raises announce a pane move inside an outer transaction
- where: src/focus/announcer.ts:73 (bindAnnouncer)
- scenario: Focus a lower window in a desktop with raise: 'focus' inside store.transact(() => store.focusNode(id), 'select'). The store emits only the outer transaction's boundaries, so the automatic raise's node.reordered event is announced as a move. The same focus change outside the outer transaction suppresses the move announcement.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts, src/store/events.ts
- size: design
- cause: the outer transaction label is used to infer the cause of a reorder
- confidence: sure

## Move announcements count siblings using geometry from before the move
- where: src/focus/announcer.ts:21 (positionIn)
- scenario: Move a focused pane into slot 1 of an unpinned grid with maxItems: 2 and two visible panes A and B. The committed order is A, moved pane, B, and the new layout withholds B. The synchronous move listener runs before the React layout updates the geometry registry, still counts B, and announces position 2 of 3 instead of position 2 of 2.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: committed order is combined with pre-commit layout geometry
- confidence: sure

## Crossing a hidden sibling announces a move to the same visible position
- where: src/focus/announcer.ts:73 (bindAnnouncer)
- scenario: In child order [Editor, hidden pane, Preview], reorder focused Editor to raw index 1. Editor remains the first of the two visible panes and the layout does not move it. The raw index comparison still causes the announcer to say that Editor moved to position 1 of 2.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/store/move/reorder.ts
- size: function
- cause: raw indexes trigger announcements described in visible positions
- confidence: sure

## A mounted child container can take its visible parent out of the focus ring
- where: src/focus/navigable.ts:46 (navigableLeaves)
- scenario: A visible focusable Panel has a nested group that was registered without showNode, and the group already has a visible child. The React Container excludes the group because it is still mounted. Navigation counts the group because it has childOrder entries, skips the visible Panel as a non-leaf, then finds no published geometry below the group. The only rendered Panel disappears from both the initial Tab entry candidates and F6 navigation.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: the mounted-container exception for standalone roots is applied to parented children
- confidence: sure

## Collapse requests remove fully drawn grid panes from keyboard navigation
- where: src/focus/navigable.ts:59 (navigableLeaves)
- scenario: In a 2-by-2 grid, one cell is an empty focusable container and the other three cells are open panels. With collapsePolicy: collapse(), the empty cell asks for zero extent. Both tracks it shares stay open because other panels use them, so grid lays out a full cell that can take pointer focus. Home, End, arrows using geometry, and F6 all skip that visible cell despite its valid rectangle.
- evidence: read
- severity: medium
- fix: src/layout/grid/layout.ts
- size: design
- cause: a requested collapse extent is treated as the effective rendered size
- confidence: sure

## Strategy navigation can select a pane that the geometric fallback knows is collapsed
- where: src/focus/resolve.ts:127 (builtinResolve)
- scenario: A custom strip strategy steps to its next item for Right. An empty focusable dock has just lost its last child under collapsePolicy: collapse(), but the geometry registry still has its pre-collapse rectangle. With the override, Right focuses the dock about to disappear. Returning undefined from the same hook makes the fallback skip the dock using the current collapse answer and focus the next visible pane.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: strategy results bypass the collapse check applied to geometric candidates
- confidence: sure

## Built-in navigation can focus a pane already hidden in truth
- where: src/focus/resolve.ts:36 (directional)
- scenario: Display A, B and C in a row with lifecycle dwell, then hide B while A has focus. Before that hide publishes, Right without an override still scores B using its published visible record and rectangle. The binding focuses B in truth, and once B disappears there is no second hide to trigger succession. A strategy that explicitly returned B would instead be rejected by the truth-based check and sent back to the same fallback that can select it.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: built-in candidates are accepted from the published view without checking live eligibility
- confidence: sure

## Losing a pane on the current page can transfer focus to an inactive page
- where: src/focus/successor.ts:101 (chooseSuccessor)
- scenario: In an assigned page layout showing page 0, child order is Editor on page 0, Archive on page 1, and Preview on page 0. With Editor focused, hide or close it. Archive is lifecycle-visible, so the store focuses it while the page strategy withholds its wrapper. Preview remains rendered and should receive focus.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: design
- cause: only stacks account for strategy-withheld panes during succession
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 7 -->
