## The pointer controller contains DOM access outside the adapter boundary

- where: src/dnd/DragController.ts:62 (rectOf)
- scenario: A host imports the public controller for a pointer drag. The module measures elements, accesses their documents and scroll positions, and stamps attributes directly. Under the audit's filename boundary these operations belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM implementation lives in a module outside the adapter boundary
- confidence: sure

## An arrange-locked parent shows an accepted reorder that cannot commit

- where: src/dnd/DragEngine/accept/check.ts:42 (checkAccept)
- scenario: Drag a strip child with no move lock to another seam in its own parent while the parent has lock.arrange. Hover accepts but commitDrop calls moveNode, whose same-parent path goes through reorderInParent and throws on the parent's arrange lock. The documented drag-reorder permission and the commit need to agree.
- evidence: read
- severity: medium
- fix: src/store/move/reorder.ts, src/store/move/move-node.ts
- size: function
- cause: same-parent move delegates to an arrange-gated reorder
- confidence: sure

## Inserting from a controlled floating parent drops the dock cleanup

- where: src/dnd/DragEngine/commit/drop.ts:103 (commitDrop)
- scenario: Drag a floating item out of a controlled desktop into the insertion seam of an uncontrolled tear-enabled stack. Acceptance permits the insert. commitControlled then notifies the source owner and suppresses the dock, so a host following the supplied order can move the item but retain its floating placement, tear size and source float state. Structural dock operations need to preserve both the order ownership contract and the dock metadata.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: dock restrictions check the destination control only on insert
- confidence: sure

## A tear can leave the tab resized and marked floating inside its original stack

- where: src/dnd/DragEngine/commit/tear.ts:25 (dropTear)
- scenario: Tear a sized tab onto a floating ancestor whose host sets lock.arrange from a synchronous node.hintsChanged listener. floatNode validates before writing, then changes the tab's preferred size and placement before setContainerState throws on the new lock. The caught drop failure leaves the tab in its stack with the tear size and float metadata because the transaction has no rollback.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: intermediate writes notify before the tear's remaining guarded mutations
- confidence: sure

## Docking onto an existing stack can use a destination that disappeared as a stack

- where: src/dnd/DragEngine/commit/drop.ts:54 (commitDrop)
- scenario: Drop a desktop window onto a tab in a tear-enabled stack. A transaction.begin listener switches that stack to strip, for example while applying a pending layout change. The dock branch retains the old decision and still strips the window's desktop metadata, moves it into the strip, and writes stack selection. The ordinary stack operation rechecks the target tab and the parent's strategy after transaction.begin.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: function
- cause: the existing-stack dock bypasses the stack operation's live destination validation
- confidence: sure

## Removing a layered target can leave the old hover in place under a stationary pointer

- where: src/dnd/DragEngine/engine.ts:118 (addDropTarget)
- scenario: Target B has a base registration at depth 3 and an override at depth 1. Target A overlaps it at depth 2 and currently wins. Unregister B's override while the cursor stays still. B now wins hit-testing, but the removal only resamples if B already owns the hover. The preview keeps showing A until movement or release, when a drop can land on B.
- evidence: read
- severity: medium
- size: line
- cause: removal assumes only the current winner can affect hover
- confidence: sure

## A scrolled-away nested target can steal a drop through its ancestor's clip

- where: src/dnd/DragController.ts:86 (targetBounds)
- scenario: Put a reorderable nested container inside a scrolling outer Container and scroll the nested container partly out of the outer viewport. Drag over another target beside the viewport where the clipped portion's bounding rect still extends. The outer target clips its own registration, but the inner one with no scrollEl reports its full rect and can win by depth even though the pointer is outside its visible area.
- evidence: read
- severity: medium
- size: function
- cause: hit bounds clip only against the target's own registered scroller
- confidence: sure

## An auto-unsplit projection can count the wrong children of the destination

- where: src/dnd/DragEngine/accept/prospective.ts:45 (prospectiveItems)
- scenario: A destination with autoUnsplit holds a single autoPrune group that contains the source. Drag the source directly into the destination. The projected list contains the source, but the actual arrival is followed by pruning the emptied group, then unsplitting the destination and lifting the source to its grandparent. The insertion preview already recognizes this case through insertionDissolvesTarget, while destination acceptance still calls policies with a child list that never survives the drop.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: departure projection stops at a destination that can itself settle
- confidence: sure

## Assigned-page policy sees the incoming child's page from its old container

- where: src/dnd/DragEngine/accept/prospective.ts:73 (prospectiveItems)
- scenario: Drag a pane assigned to page 2 into a mounted assigned pager showing page 0. A target policy filtering projected items by placement.page sees page 2 and can admit the drop based on spare room there or veto it incorrectly. The pager's canAccept explicitly treats the source as an arrival on the shown page, and the mounted pager's land hook writes page 0.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: design
- cause: the prospective placement omits the destination strategy's arrival assignment
- confidence: sure

## A policy that sorts its input changes the strategy's subsequent acceptance decision

- where: src/dnd/DragEngine/accept/check.ts:174 (checkTargetPolicy)
- scenario: A target policy sorts the supplied items by size to evaluate its own rule and returns undefined to defer. The declared AcceptItem array allows in-place sort, and the same sorted array goes to canAccept. An order-sensitive packing strategy now evaluates a different order from the order the drop will commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/types.ts
- size: design
- cause: the policy and strategy share a mutable prospective list
- confidence: sure

## A split with drop.wrap can commit the split and fail to create the inner wrapper

- where: src/dnd/DragEngine/commit/drop.ts:72 (commitDrop)
- scenario: Configure drop.wrap on the target and use a transaction.begin listener to register the ordinary pane or group whose id collides with the generated wrapper id. The wrapper id was checked before the transaction began. The split commits first, then wrapper registration throws on the duplicate id. The original drop remains half applied with the dragged pane directly in the strip.
- evidence: read
- severity: low
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: wrapper id validation precedes synchronous transaction listeners
- confidence: sure

## A non-scrolling nested drop target stops its outer container's edge scrolling

- where: src/dnd/DragEngine/engine.ts:245 (sample)
- scenario: Drag along the bottom edge of a scrolling Container, then pass over a nested drop-enabled group near that edge. The nested target wins hit-testing but has no scroller. The engine replaces the outer scroll target with the group, so the outer list stops scrolling while the pointer is still in its edge margin. The nested group can keep the drop while its scrolling ancestor still supplies the edge scroll.
- evidence: read
- severity: medium
- size: function
- cause: scroll ownership is assigned directly from the deepest drop hit
- confidence: sure

## Acceptance omits the collapse extent that layout uses for empty child containers

- where: src/dnd/DragEngine/accept/prospective.ts:65 (prospectiveItems)
- scenario: Use the built-in collapse policy with an empty sibling group and a layout strategy whose admission check budgets a fixed extent per child except for collapsed children. The rendered row gives that group a collapse extent of zero, but prospectiveItems uses nodeToLayoutItem and supplies no collapse value to the same strategy's admission check. The strategy counts room the sibling does not occupy and can reject a drop that fits.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: acceptance omits the collapse projection from the layout input
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 13 findings, files read: 8 -->
