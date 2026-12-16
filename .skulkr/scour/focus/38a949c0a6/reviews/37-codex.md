## A cross-parent move counts a pane the destination never places
- where: src/focus/announcer.ts:140 (bindAnnouncer)
- scenario: A canvas host lays out a grid with `overflowMode: 'unplaced'` at a size that fits two fixed cells. Move the focused pane into that full grid. The headless projection has no viewport, and the geometry source reports the incoming pane as unplaced. The cross-parent exception includes it anyway and announces "position 3 of 3". The announcement should omit the position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional reachability exception for the moved child
- confidence: sure

## Revealed siblings enter the announced order even when measurement says they were withheld
- where: src/focus/announcer.ts:141 (bindAnnouncer)
- scenario: In one task, show a hidden child at the tail of a pixel-bounded grid and insert the focused pane from another parent into a cell that fits. A canvas host with no ContainerHost reports the shown child as unplaced with no rect. The newly-shown exception counts it in the total anyway. Explicit unplacement should exclude it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: recent lifecycle transition overrides explicit unplacement
- confidence: sure

## A rect-only geometry source makes a collapsed grid rail a keyboard destination
- where: src/focus/navigable.ts:56 (isOpenPane)
- scenario: A canvas host uses the documented rect-only GeometrySource over grid placements. A focusable empty container is alone in its column and the collapse policy holds it at 24 px. The grid emits a usable-size rect marked collapsed. With no ContainerHost, shownChildren falls back to grid tiling without a viewport, which lists the rail because it owns a cell. Directional and cycle navigation can then focus the rail. The layout's collapsed placement should keep it out of navigation.
- evidence: read
- severity: medium
- fix: src/focus/types.ts
- size: function
- cause: viewport-free tiling loses the collapse flag on the supplied rect
- confidence: sure

## Successor projection skips state initialization when departure clears persisted state
- where: src/focus/strategy-visibility.ts:214 (shownChildren)
- scenario: A custom strategy has optional state, seeds the displayed child in initialState, and returns undefined from depart to reset when that child is removed. Closing the focused child makes the projection call layout with undefined, while ContainerHost reseeds before laying out the remaining items. If the strategy displays only the child selected by seeded state, succession sees an empty branch and can leave focus unset while the replacement is rendered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected departure state bypasses the normal initialization path
- confidence: sure

## A sibling shown after a move can be missing from the spoken arrival position
- where: src/focus/announcer.ts:157 (bindAnnouncer)
- scenario: In a single transaction, move the focused editor into a sidebar just after a hidden sibling, then show that sibling. The sidebar can lay out and show both, but the host still has no rect for the revealed sibling at announcement time. Even when the final strategy projection includes the sibling and geometry measures other panes, the announcement filters the sibling out because the reveal happened after the move event. Showing the sibling immediately before the move yields a different spoken position for the same final arrangement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal snapshot captured at the move event rather than at settlement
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

<!-- done: 5 findings, files read: 9 -->
