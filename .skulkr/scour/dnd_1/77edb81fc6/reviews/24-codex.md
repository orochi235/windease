## The drag controller reads and writes the DOM outside the designated adapter files
- where: src/dnd/DragController.ts:63 (rectOf)
- scenario: A headless consumer registers a drop target through this core-path class and samples the pointer → the controller requires an Element and reads its client rect, then stamps DOM attributes when it hovers. The audit's DOM boundary requires those operations to live in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM adapter implemented under a core filename
- confidence: sure

## Structural drops can ignore a destination policy change during transaction.begin
- where: src/dnd/DragEngine/commit/drop.ts:71 (commitDrop)
- scenario: An ordinary stack or split drop passes acceptance, then a transaction.begin listener sets the destination's accepts config to false → the store's structural guards still pass and the wrap commits. Dock insertion and tear already recheck acceptance inside their transactions, after the same observers have run.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: structural commits perform only store-level revalidation
- confidence: sure

## A wrapper around a floating pane is checked with the wrong preferred size
- where: src/dnd/DragEngine/accept/prospective.ts:144 (projectedWrapItems)
- scenario: Split onto a torn-out desktop pane whose tear-size record is still current and whose turn makes its replacement footprint wider → an acceptPolicy checking the prospective wrapper width sees the rotated preferred size from replacementSizingHints. The committed wrapper instead takes the unrotated recorded tear size from prepareFloatWrap. A policy imposing a width limit can reject a wrapper that would fit.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: wrapper projection omits floating size inheritance
- confidence: sure

## Paint-contained overflow remains a drop target outside its visible area
- where: src/dnd/DragController.ts:143 (targetBounds)
- scenario: A nested drop target protrudes outside a parent styled contain: paint with the default overflow: visible → CSS clips it at the parent's padding edge, but hit-testing only clips on overflow and can accept a drop on the invisible part.
- evidence: read
- severity: medium
- size: function
- cause: paint containment detected only for containing blocks
- confidence: sure

## A tear can still move its source after the gesture is canceled
- where: src/dnd/DragEngine/commit/tear.ts:20 (dropTear)
- scenario: A transaction.begin observer cancels the controller when it opens a modal during a tear → the engine clears the active gesture, but the transaction callback checks acceptance by ID and floats the tab anyway. The same ordering also lets a newly registered tab with the original ID be floated if the callback unregisters and replaces the source in the same stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/drop.ts
- size: design
- cause: nested commit no longer checks the live gesture and source identity
- confidence: sure

## Implicit append skips an order-sensitive strategy check on same-parent drops
- where: src/dnd/DragEngine/accept/check.ts:238 (checkTargetPolicy)
- scenario: Register a drop target with bounds only for a container whose custom strategy requires its first pane to stay first. Drag that first pane over the target → the no-seam drop appends it without calling canAccept. An explicit insert at the end sends the same proposed order to canAccept and is rejected.
- evidence: read
- severity: medium
- size: function
- cause: acceptance depends on whether the append was explicit
- confidence: sure

## Cloning application data makes hover cost depend on full nested payloads
- where: src/dnd/DragEngine/accept/check.ts:273 (policyVerdict)
- scenario: A small container holds panes whose JSON-safe placement metadata contains sizeable arrays of application records, and its drop policy only checks the incoming ID → every pointer sample recursively copies the whole payload and the full config before the constant-time policy runs. The per-sample cost grows with the payload even when the item count is fixed.
- evidence: read
- severity: medium
- size: design
- cause: eager recursive policy input copies on the hover path
- confidence: sure

## Tear sizing feeds a border box to a strategy that lays out the content box
- where: src/dnd/DragEngine/commit/tear.ts:77 (layoutFrame)
- scenario: Tear a tab from an auto-measured stack whose registered element has a visible border and no explicit tearSize → the controller's frame includes the border, while the mounted stack uses the ResizeObserver content extent. The engine reruns the stack layout with the larger box, so the floated pane is sized larger than the body it came from.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: strategy viewport inferred from the outer hit-test frame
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

<!-- done: 8 findings, files read: 8 -->
