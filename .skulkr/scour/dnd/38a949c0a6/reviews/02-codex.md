## Replacing a hovered target can leave its old element highlighted after the drag
- where: src/dnd/DragController.ts:237 (reflectHover)
- scenario: Hover element A, register element B for the same node, then cancel while both remain mounted → cleanup looks up B by ID, leaving A's data-drop-target attribute set after the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hover stamp tracks node ID instead of element identity
- confidence: sure

## Overlapping registrations on the same element lose the surviving target's hover styling
- where: src/dnd/DragController.ts:185 (registerDropTarget cleanup)
- scenario: Register the same ID and element twice with different options, then dispose either registration while the other remains → cleanup deletes the element map entry because the two registrations share element identity, so the remaining engine target can accept drops but cannot display hover attributes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: element identity used as registration identity
- confidence: sure

## Drag geometry reads the DOM from an unsuffixed core module
- where: src/dnd/insertionIndex.ts:38 (childRectsForContainer)
- scenario: The React container harvests its children through this helper → the DOM-independent DnD module queries elements and calls getBoundingClientRect, where the core boundary requires those reads to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/index.ts
- size: design
- cause: DOM harvesting lives beside core arithmetic
- confidence: sure

## The DOM drag controller lives outside the designated adapter paths
- where: src/dnd/DragController.ts:157 (registerDropTarget)
- scenario: Register and hover a scrolling React drop target → the controller reads element geometry, changes scroll offsets, and writes hover attributes from an unsuffixed file outside src/react, violating the brief's DOM boundary.
- evidence: read
- severity: low
- fix:
- size: design
- cause: DOM adapter is in an unsuffixed core file
- confidence: sure

## A wrap ID collision leaves the split committed without its wrapper
- where: src/dnd/structuralDrop.ts:56 (dropSplit)
- scenario: Enable drop.wrap and supply a makeStackId callback that returns an existing group ID → splitInto moves both panes and creates the strip, then wrapper registration throws DuplicateNodeError, leaving a partial split committed. The ID needs validation before the split mutates the store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper allocation happens after the first mutation
- confidence: sure

## Invalid move destinations can appear accepted and reach controlled callbacks
- where: src/dnd/DragEngine.ts:515 (checkAccept)
- scenario: Drag a group over its nested registered container → hover says accepted. An uncontrolled drop then hits the store's cycle guard, while an order-controlled source receives a callback proposing the impossible reparent. A target left registered after its container is unregistered can likewise appear accepted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acceptance omits destination capability and ancestry checks
- confidence: sure

## Source locks acquired during a drag are ignored by acceptance
- where: src/dnd/DragEngine.ts:515 (checkAccept)
- scenario: Begin a drag, then set lock.move on the source or lock.dragOut on its current parent before release → hover and release still accept the drop. Ordinary commits fail in the store, controlled callbacks still receive the move, and a same-parent cell drop directly changes placement despite the lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source locks are checked only on begin
- confidence: sure

## Structural drops can show acceptance despite locks that prevent the commit
- where: src/dnd/DragEngine.ts:707 (checkIntent)
- scenario: Drag into a target with lock.dragOut and hover a stack or split band on its child, or hover a split onto a lock.resize pane with fixed placement.size → hover accepts, but stackNodes or splitInto rejects because wrapping takes the onto child out of its parent or clears its fixed size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hover guard omits structural move and size permissions
- confidence: sure

## A stale structural intent can commit under another parent
- where: src/dnd/DragEngine.ts:726 (checkIntent)
- scenario: Hover an onto pane in A, then move that pane to B before release without another cursor sample → release still runs A's accepts and controlled checks, then stackNodes or splitInto restructures B. B's drag-only acceptance and order control are bypassed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached onto child is never verified against hovered parent
- confidence: sure

## Special drops mutate a controlled source's child order directly
- where: src/dnd/DragEngine.ts:841 (commitDrop)
- scenario: Drag from a parent owning its child order into an uncontrolled destination's empty grid cell, split or stack band, or floating tear target → the special drop changes the source order in the store and skips its commit callback. A plain insertion with the same parents hands the change to the source controller.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: special branches bypass source-side order control
- confidence: sure

## Canceling from a flushed hover listener can make drop throw
- where: src/dnd/DragEngine.ts:819 (drop)
- scenario: With a deferred scheduler, subscribe to cancel when the cursor enters a forbidden region, queue a sample there, then release before the frame → flushing notifies the subscriber and clears active, then drop destructures null.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag activity assumed after subscriber notification
- confidence: sure

## Edge scroll queues a frame that survives a completed drop
- where: src/dnd/DragEngine.ts:996 (clear)
- scenario: Release while an edge-scroll sample is queued → drop flushes the sample and autoScroll queues another frame. The successful commit leaves that frame and its point pending. A second drag begun before the frame can inherit the first drag's cursor and target before it has supplied a sample.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: successful teardown leaves scheduled hover work
- confidence: sure

## A stage in which a child has never been shown can fill the drop capacity
- where: src/dnd/DragEngine.ts:624 (prospectiveItems)
- scenario: Register a dock child but leave it in its initial lifecycle state until the host is ready, then drag a visible panel into a dock with accepts.max of 1 → the never-shown node is counted, so the empty rendered dock rejects the panel even though its visible count after the drop would be one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: acceptance filters out hidden and destroyed children only
- confidence: sure

## A same-cell sample reports a spurious hover change
- where: src/dnd/DragEngine.ts:178 (sameIntent)
- scenario: Keep a cursor still on a grid cell near a scrolling edge while frame sampling continues → the grid returns the same coordinates in a fresh cell intent each time, so the engine publishes repeated hover updates even though cursor, intent and verdict are unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: intent equality omits the cell variant
- confidence: sure

## A torn tab uses screen pixels as layout pixels in a scaled view
- where: src/dnd/DragEngine.ts:915 (dropTear)
- scenario: In a desktop displayed at 2×, release a tab 200 screen pixels from the desktop's origin → the stored x is 200 layout pixels so it appears 400 screen pixels away. Without tearSize, the stack is also laid out at its measured screen extent, inflating the floated body.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: tear geometry has no screen-to-layout conversion
- confidence: sure

## Class-based drop targets lose their geometry methods at registration
- where: src/dnd/DragEngine.ts:281 (mergeTarget)
- scenario: Register a canvas view that implements DropTarget with a normal class method bounds() → Object.entries skips the prototype method, so the merged target has no bounds method and pointer sampling throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registration flattens target instances into plain objects
- confidence: sure

## Cleaning up layered DOM targets out of order can restore an unregistered element
- where: src/dnd/DragController.ts:185 (registerDropTarget cleanup)
- scenario: Register distinct elements A, B and C for one node, dispose B, then dispose C → the engine restores A but the controller restores the disposed B. Hover paints B, and disposing A leaves B retained in the element map.
- evidence: read
- severity: low
- fix:
- size: function
- cause: saved predecessor ignores intermediate removals
- confidence: sure

## The direct-child rectangle helper includes nested nodes on unmarked hosts
- where: src/dnd/insertionIndex.ts:38 (childRectsForContainer)
- scenario: Call the exported helper on an unmarked wrapper containing one direct data-node element and another data-node inside that child's unmarked chrome → both parent attribute reads return null, so the nested node adds a phantom seam despite the direct-child contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child ownership inferred from equality of missing attributes
- confidence: sure

## The midpoint API allows bounds that cannot be read on the selected axis
- where: src/dnd/insertionIndex.ts:16 (insertionIndexByMidpoint)
- scenario: A typed consumer supplies left/right bounds and forwards an axis that resolves to y → the casts read missing top/bottom values and the function returns the end index for every cursor. The types even allow a mix of bounds that works on neither axis.
- evidence: read
- severity: low
- fix:
- size: design
- cause: axis and bounds are typed independently
- confidence: sure

## A grid drop can claim a cell that became occupied after hover
- where: src/dnd/DragEngine.ts:823 (drop)
- scenario: Hover an empty cell in a cell-enabled grid, then have the host assign a sibling to that cell before release without more pointer input → release rechecks capacity but reuses the old cell and writes a conflicting placement. In the default grid one of the panes becomes unplaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop revalidates acceptance against stale geometry intent
- confidence: sure

## Release coordinates are ignored by the DOM pointerup safety net
- where: src/dnd/DragController.ts:257 (bindWindowUp)
- scenario: Lose pointer capture and release over a new target before another pointermove is delivered to the drag host → the safety net commits at the previous point even though its pointerup event carries the release coordinates.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: release calls drop without forwarding the pointer position
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 21 findings, files read: 11 -->
