## A move announcement can omit the ordinal of a newly admitted pane
- where: src/focus/announcer.ts:146 (bindAnnouncer)
- scenario: Move the focused editor into a destination with a filtered layout, such as an assigned page. The destination previously reported the editor's ID as unplaced during a drag preview, and the drop admits it onto the current page. If geometry still reports that old placement status when the deferred announcement runs, the current strategy projection includes the editor but the old isPlaced=false excludes it before the cross-parent arrival exception can apply. The announcement gives only the destination name instead of the editor's new position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale geometry vetoes freshly projected arrival
- confidence: likely

## Reorder announcements use current placement in the old collapse-policy query
- where: src/focus/strategy-visibility.ts:245 (shownChildren)
- scenario: An empty drawer's collapse policy reads its placement cell through getNode and holds it closed only when that cell is set. Reordering the drawer within its parent clears the cell. The announcer supplies the old placement snapshot for its before projection, but the collapse callback sees the already-cleared live cell while computing that projection. The drawer can be counted as open on both sides, masking the change to the focused sibling's ordinal or sibling count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection overrides are applied to layout items only
- confidence: sure

## Keyboard navigation ignores known off-page panes in an unbound layout
- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: A canvas uses runStrategyForContainer with an assigned page strategy and uses its retained pane bounds as the geometry source. After changing pages, a pane on the old page can still have a rectangle. The page's shownChildren query can exclude that pane and succession consults it, but navigation skips the projection because the strategy has no ContainerHost and is not a stack. With no collapse answer, the stale rectangle passes eligibility and focus can move off-page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility checks gated on host or stack identity
- confidence: sure

## A headless layout loses the viewport needed to predict successor visibility
- where: src/focus/strategy-visibility.ts:81 (noteHeadlessStrategy)
- scenario: A canvas lays out a flowed page with runStrategyForContainer. The focused editor is on the current page and its next structural sibling is on a later page. Hiding the editor can leave that sibling on the later page if the earlier items still fill the page. The remembered strategy has no viewport, so flowed page shownChildren returns undefined and succession can focus the off-page pane. The same layout driven by ContainerHost can project pagination and reject it.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: headless registry retains strategy identity without layout inputs
- confidence: sure

## One navigation keystroke re-lays out a flat container for every candidate
- where: src/focus/navigable.ts:88 (canNavigateTo)
- scenario: Cycle focus through a measured grid of 200 focusable cards. navigableLeaves calls canNavigateTo for each card. Each call goes through isOpenPane for that card and again when getAncestors includes the card itself. Each check projects the same full grid and can run both shownChildren and layout. A single F6 or geometric arrow can thus run hundreds of whole-grid calculations, even though one projection can answer visibility for all siblings.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: design
- cause: full parent projection repeated per candidate
- confidence: sure

## Hiding a pane looks like removing its structural slot to collapse policy
- where: src/focus/strategy-visibility.ts:224 (shownChildren)
- scenario: A strip contains the focused editor, an empty focusable drawer, and logs, in that order. A collapse policy closes the drawer only when it is first in the parent's childOrder. Hiding the editor keeps its slot in childOrder, so the actual layout leaves the drawer open. Succession supplies the editor as omitted to collapseProjection even with removeSlot=false, and that removes the editor from the policy's view of childOrder. The drawer appears closed and focus skips to logs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hide and unregister share structural omission in collapse queries
- confidence: sure

## An explicit no-drag geometry answer still lets host drag state affect navigation
- where: src/focus/strategy-visibility.ts:223 (shownChildren)
- scenario: A geometry adapter ends a drag and returns null from activeDrag while a ContainerHost still holds the prior drag until its next update. The strategy navigator receives the resting layout items, but canNavigateTo omits navigationDrag from its visibility query and shownChildren then reuses the host's old drag. For example, a drag-expanded drawer can displace a normal pane from a bounded strip in the visibility check even though the resting layout puts that pane on screen.
- evidence: read
- severity: low
- fix: src/focus/navigable.ts
- size: function
- cause: omitted override conflates no drag with use host drag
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
