## An insert from a controlled floating parent reports a dock the engine cannot perform
- where: src/dnd/DragEngine/accept/check.ts:78 (checkAccept)
- scenario: Register an order control for a floating parent and drag one of its floating children into an uncontrolled stack with tear: 'float'. The ordinary insert is accepted using the docked placement and restored size. commitControlled then hands the source reorder to the host and returns before dockNode runs. Even a host that correctly commits the new orders has no instruction to restore the size, clear the floating keys, or release the old floating state.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: dock detection guards only destination ownership
- confidence: sure

## Acceptance sees the old pane's sizing constraints in a newly created group's slot
- where: src/dnd/DragEngine/accept/prospective.ts:65 (prospectiveItems)
- scenario: Split a grid child with a two-column span into a group and give the grid a drop policy that inspects the slot's prospective size hints or lock fields. The policy sees the old pane and its original hints and locks, while splitInto creates a container with the pane's placement and no pane hints. The surrogate ID is documented, but the actual sizing and lock fields can cause the policy to veto a group it would accept or accept one it would veto.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old pane used wholesale as wrapper surrogate
- confidence: sure

## Hover acceptance scans the entire source container for an unrelated drop
- where: src/dnd/DragEngine/accept/prospective.ts:45 (prospectiveItems)
- scenario: Drag one pane out of a large parented group into a nearly empty destination with a capacity limit or acceptance hook. projectDeparture filters the large source group's whole childOrder on every sample just to determine that many children remain. Work grows with the source group's size even when canAccept receives one item.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: full sibling scan to determine zero or one survivors
- confidence: sure

## A tear-enabled split can leave an empty wrapper after an observer locks the incoming pane
- where: src/dnd/DragEngine/commit/drop.ts:72 (commitDrop)
- scenario: Enable drop.wrap with a tear-enabled stack. A host's node.registered listener applies lock.move to the incoming pane when the split group or tab wrapper registers. splitInto already created and filled the split, and wrapInPlace registers and shows the new tab wrapper before its ordinary moveNode checks the new lock. That move throws and dropSplit catches it, leaving the pane in the split beside the empty wrapper. The composite operation should either finish the already-started wrap under its validated permissions or refuse before writing.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: design
- cause: wrapper fill runs a fresh permission check after structural writes
- confidence: sure

## Docking onto a tab can commit after that tab leaves the destination
- where: src/dnd/DragEngine/commit/drop.ts:54 (commitDrop)
- scenario: Drop a float onto a tab inside a tear-enabled stack. In a synchronous transaction.begin listener, move the onto-tab to a different parent while the original stack survives. The dockStack callback checks only that the stack will survive departure of the dragged node, then docks into the old stack and makes the float active there. The corresponding stackNodes path validates that the onto-tab still belongs to the original stack before it writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dock fast path omits live onto-tab validation
- confidence: sure

## A layered target registered on a different element loses its scroller
- where: src/dnd/DragController.ts:238 (registerDropTarget)
- scenario: Register a scrolling container, then register its inner body for the same ID to add ceding or acceptance behavior, as the nested-stack body registration in useDropIntentTarget.test.tsx does. The new registration supplies a scroll object even without scrollEl, and its lookup ignores earlier registrations on different elements. The merged target stops scrolling at the edge and can claim points on the body beyond the scroller's visible viewport. The underlying scroller should keep serving the layered target when it contains that body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll fallback restricted to identical elements
- confidence: sure

## A split of siblings projects the wrong order around a held pin
- where: src/dnd/DragEngine/accept/prospective.ts:50 (prospectiveItems)
- scenario: Start with [a, b, c, d], with c pinned at index 2. Split a onto unpinned b at the start edge. The acceptance policy sees [b, c, d] because a was spliced out before the code checks whether a removal requires preserving held slots. The store inserts the wrapper, removes a and b in turn, and keeps c at index 2, yielding [wrapper, d, c]. A policy that checks c's slot can reject the valid split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source removal precedes the pin repair check
- confidence: sure

## Stack creation can turn a fixed grid cell into a flow item without showing that to acceptance
- where: src/dnd/DragEngine/accept/prospective.ts:65 (prospectiveItems)
- scenario: In a grid with stack drops enabled, stack an incoming pane onto the first of two children, where the first child has an explicit cell. The policy sees the first child's cell on the surrogate for the stack. stackNodes appends the stack with that copied placement, then reorders the new stack to the first slot. That reorder clears its cell, so the stack enters grid flow even though the acceptance check evaluated it as fixed.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: wrapper repositioning clears inherited cell
- confidence: sure

## Release can commit to a replacement registration outside the pointer
- where: src/dnd/DragEngine/engine.ts:330 (drop)
- scenario: Use the controller's frame scheduler. A drag subscriber reacts to the final hover by replacing that target registration with the same ID on an element elsewhere, for example when switching which surface renders a container. Draining the replacement sample is deferred. The release sees the ID still registered and commits to it using the old surface's position and intent. The replacement's bounds or intent should be resolved before committing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release validates target identity by ID alone
- confidence: sure

## A move-time acceptance error leaves the previous hover armed and visible
- where: src/dnd/DragEngine/engine.ts:55 (DragEngine constructor)
- scenario: Move from an accepted target onto a grid with conflicting documented options such as maxItems and maxRows. Grid canAccept throws on the conflict. Release sampling cancels in the same situation, but the scheduled move sample has no cleanup, so the previous accepted target and cursor remain published and its DOM stamp stays on until another successful sample or cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampling error cleanup only covers release
- confidence: sure

## Auto-unsplit can rewrite a controlled ancestor without its callback
- where: src/dnd/DragEngine/commit/drop.ts:104 (commitDrop)
- scenario: A controlled outer container holds an uncontrolled autoUnsplit group with two panes. Drag one pane out of the group into a different uncontrolled container. Neither immediate parent has an order callback, so commitControlled falls through to moveNode. The store then dissolves the group and replaces it with the survivor in the controlled outer container. The owner of that child order receives no callback and can reassert its old order on the next render.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/controlledOrder.ts, src/store/move/settle.ts
- size: design
- cause: controlled ownership checks omit automatic ancestor rewrites
- confidence: sure

## A cached tear still scans every tab on each hover sample
- where: src/dnd/DragEngine/commit/tear.ts:104 (tearSizeReader)
- scenario: Hover a float destination with one visible child while tearing from a large stack without tearSize. Even with an unchanged cached body size, every sample builds and filters the source's whole child array and compares its records before checking destination acceptance. A stack with many tabs makes the acceptance cost grow independently of the prospective destination item count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache validation walks all source children per sample
- confidence: sure

## Releasing a fixed cell can overflow a grid during a same-parent reorder
- where: src/dnd/DragEngine/accept/check.ts:181 (checkTargetPolicy)
- scenario: In a grid with cols: 2 and maxRows: 1, put a single-cell pane at column 0 and a pane with span.cols: 2 at column 1. The latter fits because its fixed cell clips its span to one column. Drag it to a flow insertion seam in the same grid. The drop clears its cell, so the two panes now request three cells and one goes unplaced. The prospective items already show that change, but the same-parent insert bypasses canAccept.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-parent capacity exemption assumes unchanged footprint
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
