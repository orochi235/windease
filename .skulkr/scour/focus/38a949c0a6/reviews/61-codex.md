## Moving and reordering a focused pane in one transaction announces its destination twice
- where: src/focus/announcer.ts:270 (bindAnnouncer)
- scenario: Move the focused Editor from one strip into the end of another strip containing two panes, then reorder Editor to the first slot in the same store.transact callback. The queued reorder announces “Editor moved to position 1 of 3” at transaction.end. The deferred move then announces “Editor moved to Target, position 1 of 3”. The user hears two reports for the same final placement, even though the intermediate placement was never presented.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: move and reorder queues do not coalesce
- confidence: sure

## An arrival can bypass an ancestor's explicit unplaced verdict
- where: src/focus/announcer.ts:72 (shownBranch)
- scenario: Move a focused pane into a previously empty dock in a custom renderer. The renderer withholds the dock for capacity, reports isPlaced(dock) as false and still reports its prior collapsed state. With no registered strategy projection for the dock's parent, the collapse policy now returns null because the dock has a child. The arrival shortcut bypasses the independent unplaced verdict and announces a destination inside the withheld dock.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: line
- cause: collapse recovery bypasses placement check
- confidence: sure

## A nested desktop's raise logic applies to panes floated by its outer wrapper
- where: src/focus/arrangement.ts:37 (desktopArrangement)
- scenario: Register floatingStrategy(desktopStrategy()) on a container with two overlapping, sized children marked placement.floating. Call store.raise on the earlier child. Desktop discovery walks through the floating wrapper and makes raise write placement.rank. The outer floating strategy assigns depth from item order and ignores rank, so the requested pane stays behind. The pane needs the raise behavior of the layer that places it.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: desktop discovery ignores wrapper item routing
- confidence: sure

## Focus projection loses strategy state transferred during an automatic unsplit
- where: src/focus/strategy-visibility.ts:388 (shownChildren)
- scenario: A mounted custom parent strategy places only the item named by its persisted state, and implements renameChild to transfer that selection when a slot is replaced. Its selected child is a two-pane autoUnsplit group holding focus. Unregister the focused pane. Projection substitutes the survivor in the item list but never calls renameChild for the parent state. The layout therefore withholds the survivor and succession skips it. The actual unsplit transfers the named selection through captureSlot and renders the survivor.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: design
- cause: projected replacement bypasses strategy slot transfer
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 10 -->
