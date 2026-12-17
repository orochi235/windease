## A strict split hides the future parent from a collapse policy
- where: src/collapse.ts:209 (resolveCollapseFor)
- scenario: Strictly split a visible empty group into a new named strip, with a collapse policy that opens a 24 px rail only when getNode(parentId) finds a strip parent. The policy sees the projected parent ID and strategy in its arguments, but getNode(parentId) returns undefined until the wrapper is registered. Strict admission counts a collapsed rail and can approve a split whose committed layout needs the extra 24 px.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: prospective parent metadata is passed separately from the policy's node view
- confidence: sure

## A collapse policy sees removed slots before pins are settled
- where: src/collapse.ts:186 (projectCollapseNodes)
- scenario: A source strip contains a one-child auto-prune wrapper, a pinned pane at slot 1, and an ordinary pane in that order. Drag the wrapper's child into a second strip with an empty rail whose policy reads the source strip's first child to coordinate the two layouts. The projected source order puts the pinned pane first. The store settles the source order to [ordinary pane, pinned pane] after pruning, so the preview and committed layout can size the rail differently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected child removal skips pin-preserving order repair
- confidence: sure

## A prospective collapse policy reads the incoming pane's old grid cell
- where: src/collapse.ts:177 (projectCollapseNodes)
- scenario: Drag a pane with a fixed cell from a grid into a strip with an empty rail. A collapse policy uses getNode on the incoming pane to decide whether it still has an explicit placement cell. The projected view reads the source grid cell even though the ordinary cross-parent move clears it. The empty rail can take a different extent in the drop preview and after the drop.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: the policy record view is built before projecting arrival placement
- confidence: sure

## Auto-unsplit projection discards a floating slot's restored size
- where: src/drop-departure.ts:72 (projectPromotion)
- scenario: Float an auto-unsplit group onto a hosted desktop at an explicit size, then drag one of its two tabs onto that desktop. The survivor takes the floating group's slot. Admission projects the survivor with its own preferredSize, while unsplitNode gives it the group's float size and rewrites the float size record. An app extending desktop with a canAccept budget based on preferred widths can admit a drop whose committed pane exceeds that budget.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion copies placement without projecting float size transfer
- confidence: sure

## Grid fit refusal can be configured without enabling cell drops
- where: src/container-config.ts:43 (DropConfig)
- scenario: A host sets a typed drop config of { fit: 'refuse' } on a grid to require a valid cell with room for the dragged span. Both React bindings leave cellAt and requireCell unset until cell is true or 'displace', so the request does nothing and the host can still get an ordinary insertion. The type should require an enabled cell mode with fit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the type allows fit independently of the cell mode it controls
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 5 findings, files read: 6 -->
