## A redirected hover policy can override the actual destination's strategy
- where: src/dnd/DragEngine/accept/check.ts:250 (checkTargetPolicy)
- scenario: A custom target returns a split onto a pane in another container whose strategy refuses the projected wrapper. The hovered target's acceptPolicy returns true for its own projected items, and the actual destination's policy defers. The engine skips the actual destination's canAccept and allows the split. The policy registered on the hovered target only overrides the strategy for that target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redirected and destination policy approvals share one strategy bypass
- confidence: sure

## An insertion can commit at a stale order index after the destination changes
- where: src/dnd/DragEngine/commit/drop.ts:148 (commitDrop)
- scenario: Drop before the destination's second visible pane. A synchronous moveNode transaction.begin observer hides the first pane. Admission translates the stored visible seam against the new child order and checks the candidate after the second pane, but moveNode inserts using the absolute index computed before the observer ran, placing it before that pane.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/options.ts
- size: function
- cause: admission recalculates the seam while mutation uses the old translation
- confidence: sure

## A clipped-out target can still capture a drag after its content is hidden
- where: src/dnd/DragController.ts:99 (establishesPositionedBlock)
- scenario: A registered absolutely positioned pane sits inside a static ancestor with content-visibility:hidden. That property both contains and suppresses its contents. The containing-block test only recognizes auto, so targetBounds skips the ancestor while searching for a positioned block. A retained nonzero descendant box can offer a drop through the hidden subtree.
- evidence: read
- severity: low
- fix:
- size: line
- cause: content-visibility containment and clipping tests disagree
- confidence: likely

## An unregistered drop target can still receive a drop
- where: src/dnd/DragEngine/engine.ts:434 (commitDrop)
- scenario: Begin a cross-container insertion and dispose the destination's drop target registration from a moveNode transaction.begin listener while leaving the destination in the store. Release initially checks the offered registration, but the later admission guard only checks the active gesture and the destination node. The source still moves into the now-unregistered target. Replacing its registration can likewise commit the old registration's seam.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: commit-time liveness omits the offered target registration
- confidence: sure

## Enabling tear docking during insertion can strand floating metadata
- where: src/dnd/DragEngine/commit/drop.ts:114 (commitDrop)
- scenario: Drag a desktop window with position and a saved float size into a stack that starts with tear disabled. A moveNode transaction.begin observer sets tear to float on the stack. Admission now projects a dock with cleaned placement and restored size, but the commit already picked the ordinary move path. The new tab retains its float placement and the desktop position remains unreleased for floating strategies that keep it in state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insertion selects the dock path before live admission
- confidence: sure

## A newly controlled destination can have its order changed without its owner's callback
- where: src/dnd/DragEngine/commit/drop.ts:124 (commitDrop)
- scenario: Release an ordinary cross-container insert while neither side has an order control. A moveNode transaction.begin listener installs an order control on the destination. The ordinary insertion check still admits the move, and the store rewrites childOrder without calling the newly registered owner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: controlled ownership is dispatched before the final admission point
- confidence: sure

## Hiding the source's containing group leaves its descendant drag armed
- where: src/dnd/DragEngine/accept/check.ts:35 (checkAccept)
- scenario: Start dragging a visible tab in a group, hide the group through a shortcut while the pointer is held, then release over an independent visible destination. Hiding the group leaves its descendant's own lifecycle visible. Destination ancestry is checked but source ancestry is skipped, so the now-inaccessible tab can move out of the hidden group.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: source eligibility only checks the dragged node's lifecycle
- confidence: sure

## Edge scrolling continues inside a target whose ancestor was hidden
- where: src/dnd/DragEngine/engine.ts:354 (autoScroll)
- scenario: A headless host provides a scroller for a visible nested target. Drag over its edge to start auto-scroll, then hide its containing group while the pointer is held just beyond the scroller's edge. Hit testing discards the hidden branch, but the next frame uses scrollTargetId and only checks the nested target's own lifecycle. A host whose geometry callbacks still report its viewport keeps receiving scroll steps for the hidden branch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: remembered scroll eligibility uses a shallower visibility check than hit testing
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
