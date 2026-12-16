## Incoming empty containers expose their old parent to collapse policies during drop checks
- where: src/collapse.ts:109 (resolveCollapseFor)
- scenario: A custom collapse policy reads getNode(id)?.membership?.parentId to collapse an empty tool tray in one zone and keep it open in another. Drag the tray between those zones. The prospective acceptance path supplies the destination as parentId, but getNode(id) still reports the source parent for an ordinary arrival. A strategy that admits or rejects the tray based on its collapsed extent can therefore use a different extent from the one the accepted drop will render.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: destination override is applied to the query but omitted from the record view
- confidence: sure

## Collapse policies can still see a dissolved group or pruned wrapper by ID in a drop projection
- where: src/collapse.ts:111 (resolveCollapseFor)
- scenario: Give an empty tool tray a collapse policy that keeps it open while a neighboring tab group exists, using getNode(groupId). Drag a pane out of that two-tab autoUnsplit group. The projected parent's child order replaces the group with the remaining tab, but getNode(groupId) still returns the live group. The same occurs for an emptied autoPrune wrapper whose ID was filtered from the parent's order. The tray uses the pre-drop extent during preview and changes extent on commit.
- evidence: read
- severity: medium
- size: function
- cause: departure projection updates child orders without removing coalesced records
- confidence: sure

## A collapse policy that reads its parent makes hover acceptance quadratic
- where: src/collapse.ts:141 (resolveCollapseFor)
- scenario: Drag a pane from a nested auto-prune wrapper up into a strip whose direct children include many empty trays. A cheap collapse policy reads getNode(parentId)?.container?.childOrder[0] to keep the first tray open. The strip's canAccept path resolves collapse for each tray, and each policy read scans and filters the same destination order to remove the emptied wrapper. With N trays, one pointermove does O(N²) work even though the policy uses one lookup per tray.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: projected records are rebuilt separately for each collapse consultation
- confidence: sure

## DropConfig accepts a fit requirement that the drop handlers ignore
- where: src/container-config.ts:43 (DropConfig)
- scenario: Set a grid's typed drop config to { fit: 'refuse' } and drag a pane whose requested span will not fit the cell under the pointer. Both React target paths enable requireCell only inside their cell-mode branch, so this configuration silently falls through to ordinary index insertion. The declared type should require an enabled cell mode when fit is set.
- evidence: read
- severity: low
- size: design
- cause: fit is typed independently of the option that enables it
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
