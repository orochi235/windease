## Stacking onto a floating pane can change its resize-locked placement
- where: src/dnd/DragEngine/accept/check.ts:101 (checkAccept)
- scenario: Give a pane a fixed placement size, tear it into a mounted floating container so the old size is saved in its float record, and then set lock.resize on it. Stack another pane onto the floater. Acceptance checks only the dragged pane's dock patch. The wrapper commit docks the onto pane with force and restores its old placement.size despite its resize lock.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts, src/tear.ts, src/store/wrap.ts
- size: function
- cause: acceptance and wrapper commit validate different placement edits
- confidence: sure

## The projected outer wrapper carries float metadata that the commit removes
- where: src/dnd/DragEngine/accept/prospective.ts:143 (projectedWrapItems)
- scenario: Tear a tab into a mounted floating container, then drop another pane onto it with a stack or split intent. The projected wrapper inherits the onto pane's float size record verbatim. prepareFloatWrap removes that record from the wrapper's placement and can derive its preferred size from the floated pane's measured extent. A target policy using either value evaluates a different wrapper than the one that would actually land.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: independent wrapper projection and float replacement planning
- confidence: sure

## An order-control callback on the final parent is bypassed when a redirected split lifts its wrapper
- where: src/dnd/DragEngine/accept/intent.ts:71 (checkIntent)
- scenario: An outer container controls its child order and contains a nested autoUnsplit group with children A and B. Drag B onto A with a split intent addressed to the nested group. The inner group is uncontrolled, and controlsDeparture stops at that group. The split replaces A and B with one wrapper, the autoUnsplit group dissolves, and the store replaces the outer parent's child with the wrapper without calling its order-control callback.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/layout-node-adapter.ts
- size: function
- cause: controlled order preflight omits coalescence of the destination
- confidence: sure

## An ordinary move can commit after its destination changes to accepts: false
- where: src/dnd/DragEngine/commit/drop.ts:142 (commitDrop)
- scenario: Release an ordinary cross-parent insert. A transaction.begin listener for moveNode sets the destination's accepts config to false. The release check ran before the transaction and moveOne checks store locks but does not enforce drag accept config, so the child still lands. The dock and tear paths explicitly recheck inside their transactions.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/store/move/move-node.ts
- size: function
- cause: acceptance check precedes synchronous transaction observers
- confidence: sure

## Structural drops can commit after transaction observers revoke acceptance
- where: src/dnd/DragEngine/commit/drop.ts:71 (commitDrop)
- scenario: A transaction.begin listener for stackNodes or splitDrop sets the destination's accepts to false while a structural drop is being released. The store revalidates structural permissions and identity but has no drag policy, and these branches never recheck the policy inside the transaction. The wrapper still gets created.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: structural commit helpers lack the live drag-policy guard
- confidence: sure

## Cancellation during a tear transaction still moves the tab
- where: src/dnd/DragEngine/commit/tear.ts:20 (dropTear)
- scenario: A transaction.begin observer calls engine.cancel while a tear transaction starts. clear removes the active gesture, but the transaction callback still has the old IDs and cursor. If the source and target remain eligible, checkAccept succeeds and floatNode moves the tab after cancellation. The same stale authorization can survive into the insert-dock and stack-dock callbacks.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: commit callbacks outlive the gesture that authorized them
- confidence: sure

## Collapse policy gets a different tear verdict from the actual hover
- where: src/dnd/DragEngine/engine.ts:242 (tryBegin)
- scenario: A floating ancestor uses an acceptPolicy that checks the proposed desktop x placement, for example to reserve the left 80 pixels. During a tear at x=150, the real hover projects the cursor position and accepts. collapseDrag().accepts for that same ancestor passes no cursor, so tearInputAt projects x=0 and refuses. A collapse policy using that answer can keep another pane collapsed while the drag is accepted.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: collapse acceptance offers a tear without the current cursor
- confidence: sure

## The standalone controller can stay stuck after the drag window loses focus
- where: src/dnd/DragController.ts:476 (bindWindowUp)
- scenario: A DOM host drives the public DragController directly, starts a drag, then the user switches windows and releases the button outside the page. The controller's window safety net only watches pointerup, pointercancel and Escape. If the page receives blur alone, the drag remains active, including its hover attributes and listeners, and the next tryBegin is refused. The repository's React pointer binding already cancels this same sequence on blur.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: standalone release safety net omits window blur
- confidence: sure

## A hidden target can keep auto-scrolling after it stops participating in hit-testing
- where: src/dnd/DragEngine/engine.ts:319 (autoScroll)
- scenario: A headless host keeps a scroller registered while hiding its store node. With the cursor just beyond its edge and a follow-up scroll frame queued, hitTargetAt skips the hidden target but autoScroll falls back to the remembered ID. It continues calling that target's scroll.by until it runs out of travel or the gesture ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: remembered scroll target bypasses lifecycle filtering
- confidence: sure

## An unscrollable clipping box can keep scheduling scroll frames
- where: src/dnd/DragController.ts:184 (scrollAxis)
- scenario: A host passes a scroll viewport whose CSS switches to overflow: clip while a drag is active. The element still has overflow dimensions, but assigning scrollLeft or scrollTop cannot move it. Every step reports that it can continue based on those dimensions, and the engine schedules another frame even though neither layout nor scroll position can change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failed scroll writes are treated as rounding whenever dimensions imply travel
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

<!-- done: 10 findings, files read: 8 -->
