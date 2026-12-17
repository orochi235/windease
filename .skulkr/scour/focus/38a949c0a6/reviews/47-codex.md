## An explicit no-drag geometry source still projects the host's active drag
- where: src/focus/navigable.ts:49 (isOpenPane)
- scenario: A geometry source implements activeDrag() and returns null while an attached host still holds its previous drag. An empty strip pane has a normal-sized measured box and no explicit collapse flag. The pane's resting layout can show it, but a collapse policy that shrinks the pane during a drag makes the stale drag's projected extent zero. The strategy gate vetoes focus based on that stale drag. The directional strategy's item projection correctly uses the geometry source's null for the same request.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/focus/resolve.ts
- size: function
- cause: explicit absence collapses into an omitted projection option
- confidence: sure

## An attached grid re-lays out the entire sibling set for every candidate
- where: src/focus/navigable.ts:121 (navigableLeaves)
- scenario: Cycling focus in a grid with hundreds of measured panes calls canNavigateTo for each pane. Each call projects all siblings and calls the same grid layout through isOpenPane and shownChildren, even though every candidate has the same parent and projection inputs. A single keypress therefore rebuilds at least quadratically many layout items, and nested grids repeat the outer layout for each descendant.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: design
- cause: full parent projection is recomputed per candidate and ancestor check
- confidence: sure

## Headless succession discards the viewport used to place the panes
- where: src/focus/strategy-visibility.ts:217 (shownChildren)
- scenario: A headless host renders a grid with cols: 1 and rows: 1 through runStrategyForContainer. A, B, and C are focusable in that order, and only B requests the explicit cell { col: 0, row: 1 }, outside the grid. The host focuses A and hides it. The next layout places C, but succession picks B because the headless focus projection remembers the strategy without the viewport and never runs the grid layout.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: the headless registration saves the strategy without its placement inputs
- confidence: sure

## Navigation can select a stale off-page pane in a headless assigned pager
- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: A headless host lays out an assigned pager through runStrategyForContainer and keeps its last measured rectangles while it changes page state. Before the measurements refresh, cycling can return a pane on the old page. Its cached rectangle passes, although the registered pager's shownChildren query can already establish that it belongs to a different page. The corresponding check rejects stale rectangles for an unbound stack.
- evidence: read
- severity: medium
- size: function
- cause: the early strategy gate is restricted to attached hosts and recognized stacks
- confidence: sure

## Unregister can stop after changing the active tab when the focus projection's child filter throws
- where: src/focus/strategy-visibility.ts:261 (shownChildren)
- scenario: A ContainerHost filter backed by the application's pane registry throws if a pane is missing. While closing the active tab, the store changes the stack fallback and then projects successor visibility, which can invoke the filter on a sibling in another branch whose application record has already been removed. The exception escapes before unregister completes. The old tab survives while its replacement is now selected. The strategy hook error guard is below the item and stack projections.
- evidence: read
- severity: medium
- size: function
- cause: host predicates run outside the projection's exception guard
- confidence: likely

## A reorder's old collapse projection reads the new placement
- where: src/focus/strategy-visibility.ts:245 (shownChildren)
- scenario: A strip contains focused Editor, an empty Drawer, and a hidden peer, in that order. A collapse policy returns extent zero for Drawer while getNode(Drawer) reports its cell assignment. Reorder Drawer past the hidden peer so reorderInParent clears its cell. Both the before and after collapse queries read the cell-free record, although the old placement is available and used for the old LayoutItem. The announcer stays silent because it computes position 1 of 2 on both sides. The position actually changed from 1 of 1 to 1 of 2.
- evidence: read
- severity: medium
- size: function
- cause: historical placement overrides reach layout items but not the collapse policy's record reader
- confidence: sure

## Move announcements omit destination peers newly admitted by layout
- where: src/focus/announcer.ts:146 (bindAnnouncer)
- scenario: Switch an attached assigned pager to page 2 and append focused Editor from another container in the same synchronous operation. The pager assigns Editor to page 2 on arrival. Notes already belongs to page 2 and precedes Editor. When the announcement microtask runs before the host republishes geometry, the new strategy projection contains both panes but Notes still has isPlaced false from page 1. The announcement says position 1 of 1 instead of position 2 of 2. Notes never changed lifecycle, so the newly shown set cannot cover the transition.
- evidence: read
- severity: medium
- size: function
- cause: stale measurements override layout admission for destination peers
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 9 -->
