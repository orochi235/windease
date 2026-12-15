## The DOM drag host sits in the core file set
- where: src/dnd/DragController.ts:62 (rectOf)
- scenario: A headless core consumer invokes the drag controller's target measurement path → it calls getBoundingClientRect directly from a core path outside src/react and outside a *-dom.ts adapter. Element measurement and mutation belong to the DOM adapter under the audit's file boundary.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts, public import and export sites
- size: design
- cause: DOM adapter lives at a core path
- confidence: sure

## A hovered target's accepts rule can be bypassed by a structural intent
- where: src/dnd/DragEngine/accept/check.ts:95 (checkAccept)
- scenario: A registered outer surface with config.accepts false resolves a stack intent onto a tab of an inner stack that accepts drops → the engine checks only the inner stack's config and the outer surface's optional acceptPolicy. The drop can land through a surface configured to refuse every drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: redirect replaces the hovered target before applying config guards
- confidence: sure

## Docking through an insert can silently skip a controlled source's dock operation
- where: src/dnd/DragEngine/accept/check.ts:78 (checkAccept)
- scenario: A floating pane belongs to a controlled desktop and is dragged onto an uncontrolled stack with tear enabled using its normal insertion target → acceptance projects dock cleanup and permits the drop, then commitControlled calls the desktop's order callback and returns before dockNode. Moving the pane in response to the callback carries its old float keys and leaves any float state or saved size behind.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: docking detected after the controlled-source check
- confidence: sure

## A replacement group is checked with measurements belonging to the old pane
- where: src/dnd/DragEngine/accept/prospective.ts:62 (prospectiveItems)
- scenario: Split onto a desktop icon or a pane with an explicit preferred size → the parent's strategy or policy sees the icon or sized pane's LayoutItem. Commit creates a group with the old placement but without the old pane's hints, natural size, or lock. An acceptance rule that reads any of those fields can answer differently for the actual child that will occupy the slot.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: onto-child stands in for the wrapper with its node-intrinsic data intact
- confidence: sure

## Acceptance can see a pin beyond the end of a split's resulting order
- where: src/dnd/DragEngine/accept/prospective.ts:62 (prospectiveItems)
- scenario: Split the first pane in [source, onto, pinned] onto the second, where the third holds pin index 2 → acceptance sees a two-item list whose final pane still says pinned: 2. The store replaces the first two panes with one group and clamps the sole surviving pin to index 1.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: pin metadata is projected only for the dragged node
- confidence: sure

## A split can commit only its first stage when a listener changes permissions
- where: src/dnd/DragEngine/commit/drop.ts:72 (commitDrop)
- scenario: Split a pane into a destination configured with drop.wrap, while an application locks the pane on node.moved when it enters the new split → splitInto has already created the split and moved both panes before wrapInPlace attempts a second move. The second move throws for lock.move after the inner wrapper was registered and shown, leaving a split with an empty wrapper. The composite drop needs to finish under a single validated permission decision or refuse before changing the tree.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: design
- cause: optional inner wrap is a separate guarded operation after the split
- confidence: sure

## A dock can target a stack that changed before the transaction began
- where: src/dnd/DragEngine/commit/drop.ts:55 (commitDrop)
- scenario: Drop a floating pane onto an existing tear-enabled stack's tab and have a transaction.begin listener change that stack to a strip or move the onto-tab elsewhere → the specialized dock branch still moves the pane to the recorded parent and sets activeId there. The ordinary stackNodes path validates that the same onto-tab still belongs to the same live stack before moving.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: direct dock bypasses stackNodes destination revalidation
- confidence: sure

## Removing an inner target leaves its ceded split preview armed
- where: src/dnd/DragEngine/engine.ts:118 (addDropTarget)
- scenario: An inner target cedes to an enclosing split resolver, then unregisters while the pointer stays still → the current hover names the outer registration, so removing the inner registration schedules no sample. The public hover retains the old ceded intent even if the outer resolver would now give a different answer or another overlapping target would win. Release samples again and can commit a different operation from the preview.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: unregister invalidates only the published hover ID
- confidence: sure

## Slow edge scrolling can stop even when the viewport has room to scroll
- where: src/dnd/DragController.ts:272 (registerDropTarget)
- scenario: Hold a pointer 47 screen pixels from an edge with the default 48-pixel margin and 16-pixel rate on a scroller that rounds scroll offsets to whole pixels → the requested step is about a third of a pixel, so the offset is unchanged and the engine ends its frame loop. Holding still in the active margin should accumulate motion until it reaches a scrollable increment.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: rounding and hitting a scroll limit both return false
- confidence: likely

## A tear can leave floating metadata behind after a store listener refuses the move
- where: src/dnd/DragEngine/commit/tear.ts:25 (dropTear)
- scenario: Tear a tab into a desktop with a different tearSize and have an application's node.hintsChanged listener set the desktop's accept lock → floatNode has already changed preferredSize and then writes floating placement before moveNode sees the new lock and throws. The tab stays in the stack with the new size and float metadata after the error is caught. A tear needs to apply the move and its metadata as one validated operation.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/move/move-node.ts
- size: design
- cause: observable writes precede a separately guarded move
- confidence: sure

## Acceptance scans unrelated source siblings on every pointer sample
- where: src/dnd/DragEngine/accept/prospective.ts:45 (prospectiveItems)
- scenario: Drag a child from a long regular list to a small target with accepts.max or a strategy that checks capacity → building the target's prospective list calls projectDeparture, which filters the entire source order even when its container has neither autoPrune nor autoUnsplit. With one target item, the acceptance cost still grows with the full source list.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: unconditional departure scan before checking coalescing flags
- confidence: sure

## An async drag subscriber can produce an unhandled rejection
- where: src/dnd/DragEngine/engine.ts:373 (emit)
- scenario: Subscribe an async listener that updates a host preview and rejects after an awaited step → its callback type is accepted and emit discards the returned promise. The failure becomes an unhandled rejection, while a synchronous throw from the same listener is caught and traced.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: subscriber error handling ignores returned promises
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

<!-- done: 12 findings, files read: 8 -->
