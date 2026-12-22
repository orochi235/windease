## Core element-frame helpers read browser geometry directly
- where: src/element-frame.ts:96 (elementFrame)
- scenario: DragController and the React workspace call elementFrame, which reads getBoundingClientRect, client dimensions and scroll positions directly in a core file. The repository boundary requires these reads to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/view-dom.ts, src/index.ts, src/dnd/DragController.ts, src/react/workspace-measure.ts
- size: design
- cause: DOM measurements implemented outside a DOM adapter
- confidence: sure

## A rotated scrollport clips drop targets on the wrong axis
- where: src/element-frame.ts:82 (clientBox)
- scenario: Rotate a 200×100 scrollport clockwise by 90 degrees and give it a 10px left border. The border should inset the screen client bounds by 10px at the top. The client calculation instead insets the screen bounds by 5px at the left and leaves their full height. DragController uses these bounds to clip drop targets, excluding part of the visible client and admitting part of the border.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: client rectangle offsets use scalar scales in an affine frame
- confidence: sure

## Collapse projection misses the active-tab transfer when the saved tab is gone
- where: src/collapse.ts:212 (projectCollapseNodes)
- scenario: A stack has a stale activeId after a tab was removed without fallback. Its first visible child is a group with autoUnsplit containing a panel and an empty tray. Move the panel elsewhere. The stack strategy's renameChild sees the saved tab is absent and names the promoted tray as activeId. The prospective projection trusts the stale ID and leaves it in config. A collapse policy that opens the tray only when the parent names it as active produces different extents before and after the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active ID consulted without verifying membership
- confidence: sure

## Collapse projection transfers zoom based on the group before its child leaves
- where: src/collapse.ts:222 (projectCollapseNodes)
- scenario: A zoomed autoUnsplit group in a strip has one visible pane and one hidden child. Moving the visible pane out leaves the group empty for collapse purposes before the hidden child is lifted. With collapse() as policy, the actual strip slot capture sees the collapsed group and leaves zoom pointing at the old ID. The projection consults the original group with the visible pane still inside and transfers zoom to the hidden child. Policies reading the projected parent config see a zoom value the transaction never writes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom transfer consults the pre-departure tree
- confidence: sure

## Promotion projection can miss the rendered size of a floating slot
- where: src/drop-departure.ts:80 (projectPromotion)
- scenario: A floating autoUnsplit wrapper has a float size record, and the host clears its preferred size while it is floating. If it has no usable natural or fixed size, but the strategy still renders a floating slot with a default extent, prepareFloatSlot can use that slot extent to size the lifted child. The departure projection only looks at item sizes and leaves the child's old hints and the wrapper's old size record in place.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: projected float transfer omits the rendered-position fallback
- confidence: likely

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts
src/element-frame.ts
<!-- done: 5 findings, files read: 7 -->
