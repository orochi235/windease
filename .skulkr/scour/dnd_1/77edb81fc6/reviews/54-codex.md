## Keyboard admission rejects an insert that legitimately dissolves its destination
- where: src/dnd/DragEngine/accept/check.ts:146 (reparentChecks)
- scenario: Call the exported applyMove with a reparent plan and no occupant to move the last child of an auto-pruning group into its enclosing auto-unsplitting container, with no policy refusing the move. Pruning the group leaves the destination with a single child, so the destination dissolves and promotes the moved pane. Pointer insertion accepts this outcome using the original destination's policy and strategy. The keyboard check returns false as soon as it sees the missing destination and rolls back the same insertion.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: keyboard admission requires the original container to survive
- confidence: sure

## An inactive content-sized tab tears out at its natural size instead of the stack body size
- where: src/dnd/DragEngine/commit/tear.ts:125 (tearSizeReader)
- scenario: Drag an inactive tab whose mounted host has a cached 260×180 natural measurement from a stack with a 600×400 body and no tearSize. The stack lays out only the active tab, so the inactive tab's body rect is taken from the active tab as a fallback. The measured size is returned ahead of that fallback, so tearing the inactive tab uses a different extent from tearing it while active. The documented default is the stack body extent.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: natural measurement takes precedence over the available body rect
- confidence: sure

## A hover cannot settle more than 32 collapse admission dependencies
- where: src/dnd/DragEngine/accept/verdicts.ts:54 (AcceptVerdicts.answer)
- scenario: With the built-in collapse({ dragTo: 80 }) policy, hover a container holding 33 empty drop-enabled trays. Give that container an acceptPolicy that checks that each tray opens, using the same item.collapse.extent check as the existing neighboring-tray test. Each tray admits the dragged pane on its own. The first trial asks about all 33, but filling the last answer evicts the first. The retry reads false for an evicted tray, and settle then skips that tray because it has already filled it once. The outer hover can refuse even though every tray independently admits the drag.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: settlement evicts dependencies before the retry can consume them
- confidence: sure

## Starting a drag from a shadow teardown observer leaves the new drag without scroll listeners
- where: src/dnd/DragController.ts:342 (DragController constructor state subscriber)
- scenario: A watchDragShadows subscriber starts a second drag when the first drag's source root is reported removed. Engine state is already idle, so tryBegin succeeds. The new drag's bindWindowScroll returns early because the previous cleanup is still installed. When the old cleanup resumes, it clears the new drag's pointer and window metadata. The second drag remains active but loses scroll-driven hover refresh and can accept geometry from the wrong document.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: teardown invokes observers before releasing session ownership
- confidence: sure

## A flow-before drop is refused as a fixed-cell drop when its destination dissolves
- where: src/dnd/DragEngine/accept/check.ts:85 (admitsOutcome)
- scenario: A destination with autoUnsplit contains one auto-pruning group, which contains the dragged pane. A drop resolver returns a cell intent with flowBefore naming that group to place the pane ahead of it in flow order. planDrop converts this to a normal insert, which removes the empty group and promotes the pane through the destination. Admission still sees the original cell intent and refuses because the destination disappeared, while an insert intent for the same seam succeeds. The flow-before drop writes no fixed grid coordinate that would require the destination to survive.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: destination survival is checked against the intent instead of the operation
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 13 -->
