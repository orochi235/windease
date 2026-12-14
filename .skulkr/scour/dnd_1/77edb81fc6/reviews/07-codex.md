## DragController performs DOM reads and writes outside the designated adapters
- where: src/dnd/DragController.ts:63 (rectOf)
- scenario: A headless consumer can import the controller, but measuring a registered target, reflecting hover, or scrolling it requires DOM operations in a file outside src/react/ and the *-dom.ts adapters. The documented DOM host behavior belongs in an adapter under the audit's DOM boundary.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM host lives in a non-adapter filename
- confidence: sure

## Capacity checks count an auto-pruned source group as a surviving child
- where: src/dnd/DragEngine/accept/prospective.ts:24 (prospectiveItems)
- scenario: A destination with accepts.max set to 2 contains a regular pane and an autoPrune group with one pane. Drag the group's last pane into the destination beside the regular pane. The prospective list counts three children and rejects the drop. The move would remove the emptied group and finish with two children.
- evidence: read
- severity: medium
- size: function
- cause: destination projection omits source ancestors removed by the move
- confidence: sure

## A controlled source can show a dock as accepted while the drop only requests an order change
- where: src/dnd/DragEngine/accept/check.ts:31 (checkAccept)
- scenario: Drag a floated pane from a desktop with controlled child order onto the tab insertion seam of an uncontrolled stack with tear: 'float'. Acceptance evaluates the pane with its floating coordinates and saved size cleaned up. The ordinary insert does pass the source control guard, so commitControlled calls the source's order callback and returns before dockNode. Applying the reported move leaves the floating placement and temporary size on the tab even though hover evaluated a dock.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: implicit docking is missing from the specialized source-control guard
- confidence: sure

## A tear uses the size from the first hover after the stack is resized
- where: src/dnd/DragEngine/engine.ts:195 (tryBegin)
- scenario: Hover a tear destination when the stack body is 300px wide, then resize the containing workspace before releasing. The release samples the new target geometry but still writes a 300px preferred width. Changing tearSize during the same drag is ignored too. Release should size the float from the current stack or current tearSize.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: tear size cache lasts for the whole drag
- confidence: sure

## A layered drop registration can inherit scrolling while losing its viewport clipping
- where: src/dnd/DragController.ts:215 (clippingElement)
- scenario: Register an oversized content element with its scroll wrapper, then register the same node ID on another oversized descendant of that wrapper to override its intent. The merged target keeps the first registration's scroller, but the second registration's bounds ignore that scroller because the elements differ. A cursor over the clipped-off part can hit and drop on the invisible target.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: bounds and scrolling resolve inherited registrations differently
- confidence: sure

## A structural intent can drop through the hovered target's explicit refusal
- where: src/dnd/DragEngine/accept/check.ts:38 (checkAccept)
- scenario: An outer drop target exposes a split handle for a pane inside a nested container and registers an acceptPolicy that refuses the drop. Its resolver returns that pane's ID. Acceptance switches to the pane's actual parent and calls only that parent's policy. With no policy there, the split can commit even when the hovered target's policy returns false.
- evidence: read
- severity: medium
- size: function
- cause: structural destination replaces the policy registration as well as the store destination
- confidence: sure

## Acceptance withholds measured sizes for the destination's existing children
- where: src/dnd/DragEngine/accept/prospective.ts:47 (prospectiveItems)
- scenario: A host uses hints.sizing: { w: 'content' } and an acceptPolicy that sums measured widths to decide whether another pane fits. Existing destination panes have measured widths in the registered natural-size reader, yet only the dragged pane receives natural in the policy's input. The policy can admit a pane that will not fit beside the measured incumbents.
- evidence: read
- severity: low
- size: line
- cause: natural size reads are scoped to the dragged item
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

<!-- done: 7 findings, files read: 8 -->
