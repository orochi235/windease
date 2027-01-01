## A structural drop can move its own destination out from under the pointer while naming the wrapper
- where: src/dnd/DragEngine/accept/site.ts:117 (sameSite)
- scenario: A headless strip reports bounds from its position in its parent. Its makeSplitId callback moves the strip, with the onto-child still inside, into another visible strip whose layout puts it away from the pointer. The target and incumbent keep their IDs and lifecycle objects, so sameSite accepts the new site despite its changed outerId. The split can commit in the relocated strip even though the pointer never offered that site.
- evidence: read
- severity: medium
- size: line
- cause: destination parent is captured but omitted from the site comparison
- confidence: sure

## External order callbacks run for drops that the enclosing transaction rolls back
- where: src/dnd/DragEngine/commit/apply.ts:168 (commitOrder)
- scenario: A controlled destination's callback updates its React child-order state. The host calls drop inside store.transact, then a later store operation in the same transaction throws. The gesture settles as a rollback, but the callback already queued the new order, and React can still apply the canceled transfer. The external notification should be tied to settlement of the drop that produced it.
- evidence: read
- severity: medium
- size: design
- cause: external handoff runs before transaction settlement
- confidence: sure

## An insert that docks a float onto its current slot keeps a fixed cell the insert should clear
- where: src/dnd/DragEngine/commit/apply.ts:286 (write)
- scenario: A floated pane over a tear-enabled floating stack has a cell in its placement bag and sits last in childOrder. Drop it on its own stack's append seam to dock it. planDrop requests clearCell, but write calls dockNode without that flag. Same-parent reorder sees no index change, so it keeps the fixed cell. A subsequent switch of the stack's inner strategy to a grid places the pane at the stale cell rather than flowing it in child order.
- evidence: read
- severity: low
- fix: src/tear/dock.ts
- size: function
- cause: insert clearCell option is omitted on the dock path
- confidence: sure

## A cached collapse verdict can keep a tear's old answer when the target scrolls
- where: src/dnd/DragEngine/engine.ts:466 (tryBegin)
- scenario: A drag starts in a tear-enabled stack under a desktop. A collapse policy for an empty container in a second destination calls drag.accepts(desktop) while that destination's drop trial builds its items. The desktop's float hook records the tear's local x in state, and canAccept checks it against a cutoff. Scrolling the desktop changes its contentPoint at the stationary screen cursor without a store write. The dependency only compares the screen point, so the second destination can keep the old collapsed extent and admission result after the desktop's local point crosses the cutoff.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: tear probes track screen position without tracking local float inputs
- confidence: likely

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts
<!-- done: 4 findings, files read: 15 -->
