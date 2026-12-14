## The insertion-index module performs DOM reads outside a DOM adapter
- where: src/dnd/insertionIndex.ts:38 (childRectsForContainer)
- scenario: A host supplies a DOM-free environment per the core boundary. This core module implements queries and geometry reads on Element itself, which belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts
- size: function
- cause: DOM harvesting lives beside the pure index calculation
- confidence: sure

## A wrapper ID collision leaves a split committed after the drop fails
- where: src/dnd/structuralDrop.ts:65 (dropSplit)
- scenario: Configure drop.wrap and supply a drop ID factory that returns a fresh strip ID followed by an already registered wrapper ID. splitInto reshapes the tree, then wrapInPlace throws in registerNode. The catch logs failure but the split survives without the requested wrapper.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine.ts
- size: function
- cause: wrapper registration validated after splitting
- confidence: sure

## Layered targets can leave a stale DOM stamp and restore a detached registration
- where: src/dnd/DragController.ts:157 (registerDropTarget)
- scenario: Hover element A for a node, register element B for the same node, then sample again. Both elements now paint as a drop target because stamping tracks the node ID and only looks up B. If A unregisters while B is still registered, B's disposer still restores A from its captured predecessor. Registering two layers on the same element also breaks teardown: removing either layer deletes the element mapping even though the engine still has a target.
- evidence: read
- severity: medium
- size: design
- cause: DOM registry keeps one element and one captured predecessor per registration
- confidence: sure

## Class-based drop targets lose their required bounds method
- where: src/dnd/DragEngine.ts:296 (mergeTarget)
- scenario: Register a class instance implementing DropTarget with a normal bounds() method. Object.entries omits the prototype method. The first pointer sample calls undefined and throws, whereas an object literal implementing the same interface works.
- evidence: read
- severity: medium
- size: function
- cause: target composition assumes own enumerable properties
- confidence: sure

## Dropping into the dragged group's own descendant shows acceptance
- where: src/dnd/DragEngine.ts:529 (checkAccept)
- scenario: Drag a group over a registered container inside it with ordinary insertion enabled and no accept rules. Only a target equal to the source is rejected for inserts. The hover shows acceptance and the store refuses the drop with CycleError.
- evidence: read
- severity: medium
- size: function
- cause: descendant check only covers structural intents
- confidence: sure

## Removing the source's move permission during a drag leaves an accepted hover
- where: src/dnd/DragEngine.ts:515 (checkAccept)
- scenario: Start dragging an unlocked pane and let the host turn on its move lock or its parent's dragOut lock while it hovers a destination. The drop-time acceptance check still arms the gesture, then moveNode rejects it. A same-parent cell drop skips moveNode and actually writes the cell through the new lock.
- evidence: read
- severity: medium
- size: function
- cause: source-side locks checked only at gesture begin
- confidence: sure

## Structural drops can show acceptance for a slot in a drag-out-locked parent
- where: src/dnd/DragEngine.ts:725 (checkIntent)
- scenario: Drag a pane from another container onto an unlocked child of a strip locked on dragOut, in a region resolving a stack or split. The engine checks arrange and move but shows accepted. stackNodes and splitInto reject because committing must move the onto-child out of its parent.
- evidence: read
- severity: medium
- size: function
- cause: hover checks omit the onto-child's parent dragOut lock
- confidence: sure

## A split shows acceptance for a resize-locked fixed-size pane
- where: src/dnd/DragEngine.ts:707 (checkIntent)
- scenario: Split onto a pane with placement.size and lock.resize, or drag such a pane onto a split edge. Hover accepts it, but splitInto refuses to clear the pane's fixed size. The preview should show rejection.
- evidence: read
- severity: medium
- size: function
- cause: split acceptance omits the locks for placement changes
- confidence: sure

## Cell placement changes bypass a controlled source parent's order callback
- where: src/dnd/DragEngine.ts:711 (checkIntent)
- scenario: Drag out of a controlled list into a grid with drop.cell enabled. Releasing over an empty cell immediately removes the node from the controlled source's store order without calling its callback. Releasing over an insertion seam uses commitControlled and lets the host own the change.
- evidence: read
- severity: medium
- size: function
- cause: cell mode only checks destination order control
- confidence: sure

## Tear and structural drops mutate a controlled source parent's order
- where: src/dnd/DragEngine.ts:523 (checkAccept)
- scenario: Drag a tab from a controlled tear-enabled stack into its floating ancestor, or drag from a controlled list onto another container's split or stack band. These branches check destination control only and directly move the source, removing it from the parent's order without consulting the host.
- evidence: read
- severity: medium
- size: function
- cause: controlled order guard checks the target only for composite drops
- confidence: sure

## An unshown child consumes a visible-capacity slot
- where: src/dnd/DragEngine.ts:628 (prospectiveItems)
- scenario: Register a child without calling showNode, then drag a visible pane into its parent with accepts.max set to 1. The registered child is counted alongside the incoming pane, so the drop is rejected even though only one child would be visible.
- evidence: read
- severity: medium
- size: line
- cause: filtering only hidden and destroyed lifecycle states
- confidence: sure

## Tearing a tab out uses screen coordinates as layout coordinates
- where: src/dnd/DragEngine.ts:914 (dropTear)
- scenario: A floating ancestor is shown at scale 2. Release a torn tab 100 screen pixels from its left edge. The engine passes 100 as the layout x, so a desktop strategy draws the pane 200 screen pixels from that edge. Its inferred size similarly feeds the stack's scaled screen bounds to layout.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: tear placement and sizing lack viewport-to-layout conversion
- confidence: sure

## An inline scheduler scrolls twice for each pointer sample
- where: src/dnd/DragEngine.ts:489 (autoScroll)
- scenario: A headless engine using the default inline scheduler samples a pointer at a scrolling target's edge. autoScroll scrolls once, runs a nested sample synchronously and scrolls again before checking the re-entrancy flag. A caller receives two deltas per sample despite the documented single step.
- evidence: read
- severity: low
- size: function
- cause: guard runs after applying the scroll delta
- confidence: sure

## A pending edge-scroll sample can leak into the next drag
- where: src/dnd/DragEngine.ts:996 (clear)
- scenario: With an animation-frame scheduler, release over an edge while a pointer sample is queued. drop flushes that sample synchronously and autoScroll queues a fresh sample. Completion clears the drag but leaves the new frame and point in place. Start another drag before that frame, without supplying a new point, and the engine samples the previous cursor for the new source.
- evidence: read
- severity: medium
- size: line
- cause: successful gesture teardown leaves queued work alive
- confidence: sure

## Canceling from the final hover notification makes drop throw
- where: src/dnd/DragEngine.ts:819 (drop)
- scenario: With a frame scheduler, subscribe to drag state and call cancel when the pointer exits the host's permitted drag region. Queue an outside pointer sample and call drop before the frame. Flushing the sample notifies the subscriber, which clears active. drop then destructures null and throws.
- evidence: read
- severity: medium
- size: function
- cause: drop assumes the gesture survives synchronous subscriber callbacks
- confidence: sure

## Releasing after a target changes its drop resolver commits the old intent
- where: src/dnd/DragEngine.ts:828 (drop)
- scenario: Hover a split edge and let React re-register the target with splitting disabled before pointerup. A replacement registration still provides a target for the same ID. Without another pointermove, drop rechecks acceptance of the cached split and reshapes the tree despite the new resolver asking for insertion.
- evidence: read
- severity: medium
- size: function
- cause: drop revalidates acceptance without re-resolving the hover candidate
- confidence: sure

## Collapse policies are told that tear-only destinations refuse eligible tears
- where: src/dnd/DragEngine.ts:373 (tryBegin)
- scenario: Start dragging a tab from a tear-enabled stack that sits under a floating container configured with accepts: 'tear'. Ask engine.collapseDrag().accepts(floatingId) and it returns false. Sample the cursor on exposed space in that same container and hover returns accepted with tear: true.
- evidence: read
- severity: low
- size: function
- cause: the collapse acceptance callback omits tear classification
- confidence: sure

## Stacking onto an existing tab is refused just because that tab is move-locked
- where: src/dnd/DragEngine.ts:721 (checkIntent)
- scenario: A drop target for an existing stack resolves a stack intent onto a locked tab. stackNodes would leave that tab in place and only move and activate the source, but the engine refuses the gesture using the lock needed for a newly wrapped stack.
- evidence: read
- severity: low
- size: function
- cause: acceptance treats an existing stack like a new wrapper
- confidence: sure

## Acceptance policies see the old explicit cell for a cell drop
- where: src/dnd/DragEngine.ts:634 (prospectiveItems)
- scenario: Give a grid a policy that accepts a newly arriving panel only on its top row. Drag a panel whose previous parent put it in row 2 over an empty row-0 cell. The policy sees the old row-2 placement, though the cell drop would write row 0. A regular cross-parent insert likewise presents the old cell even though moveNode clears it.
- evidence: read
- severity: medium
- size: function
- cause: prospective source placement ignores the candidate's cell operation
- confidence: sure

## Stack-intent docking leaves floating placement and saved size behind
- where: src/dnd/DragEngine.ts:846 (commitDrop)
- scenario: Tear a pane from a stack into a desktop, then return it over a stack-on-drop band of the existing stack. The structural path calls stackNodes directly and leaves the pane's desktop coordinates, tear size record and modified preferred size. Returning over an ordinary insertion seam calls dockNode and restores them.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: only insert commits run the docking path
- confidence: sure

## The child-rect helper misidentifies nested descendants in plain markup
- where: src/dnd/insertionIndex.ts:43 (childRectsForContainer)
- scenario: Call the exported helper with a plain container that has a direct data-node child and another data-node inside an unmarked wrapper. The wrapper and container both return null for data-node-container, so the nested descendant is included and shifts insertion index calculations. The public helper promises direct children and declares no marker prerequisite.
- evidence: read
- severity: low
- size: function
- cause: ancestor identity is inferred from an optional attribute
- confidence: sure

## Pin adjustment can advance a drop past a hidden child twice
- where: src/dnd/DragEngine.ts:672 (landingIndex)
- scenario: A destination order is [P pinned at 0, H hidden, V visible]. Drop a new pane on visible seam 0. The pin resolver computes order index 1, before H, and reports that as visible seam 1. Commit translates seam 1 back to order index 2, after H, and inserts there. Showing H later reveals that the pane landed on the wrong side of it.
- evidence: read
- severity: low
- size: design
- cause: a pin-adjusted order position is committed through a lossy seam conversion
- confidence: sure

## A closed target can still receive a drop from its cached hover
- where: src/dnd/DragEngine.ts:828 (drop)
- scenario: Hover an empty, open container managed by a collapse policy, then have the host close it to extent zero while the pointer is stationary. Fresh hit-testing would skip it, but releasing with no queued sample re-offers the cached target, which does not check collapse, and moves the pane into the closed container.
- evidence: read
- severity: medium
- size: function
- cause: drop-time acceptance omits target visibility
- confidence: sure

## Insertion by midpoint can skip the first visible slot after raise reorders a strip
- where: src/dnd/insertionIndex.ts:22 (insertionIndexByMidpoint)
- scenario: A horizontal React strip starts with [A, B] and uses raise: 'click'. Clicking A moves it last in store order, so the layout shows [B, A], while Container deliberately preserves the DOM order [A, B]. Drag a new pane over the leading half of A. The midpoint scan returns seam 0 as soon as it checks A, although the requested seam lies between B and A.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: the midpoint scan assumes DOM enumeration follows the layout axis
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

<!-- done: 24 findings, files read: 11 -->
