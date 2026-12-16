## Deferred move commits with a stale insertion seam after the target's order changes
- where: src/dnd/DragEngine/commit/drop.ts:113 (commitDrop)
- scenario: Drop before a visible destination child while a transaction.begin observer inserts a hidden child ahead of it. The ordinary cross-parent move captures the childOrder index before the observer. The admission check after the observer projects the seam against the new order, but the store inserts using the old index, so the drop can land ahead of the preceding visible child.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: insertion index resolved before the move transaction
- confidence: sure

## A control installed at transaction begin is bypassed by an ordinary drop
- where: src/dnd/DragEngine/commit/drop.ts:124 (commitDrop)
- scenario: A host installs a destination child-order control in a transaction.begin listener for a cross-parent drop. The engine already chose the uncontrolled move path, and the later admission check permits ordinary inserts into controlled parents. The store changes the order directly without calling the new control.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: order ownership checked only before transaction observers run
- confidence: sure

## A target registration replaced during commit can still receive the pending drop
- where: src/dnd/DragEngine/commit/drop.ts:44 (commitDrop)
- scenario: A transaction.begin observer disposes and re-registers the destination with the same ID and a resolver for a different seam. With the controller's frame scheduler, the resulting resample has not run when the transaction continues. The commit admission checks the old candidate against the new policy and can move the child using the old registration's seam. The registration identity guard in the engine runs before this transaction.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: commit liveness tracks the gesture without tracking the offered registration
- confidence: sure

## Content inside a shadow root can scroll without refreshing the pending drop preview
- where: src/dnd/DragController.ts:585 (bindWindowScroll)
- scenario: Keep a dragged panel stationary over a drop target inside a scrollable shadow root and scroll the internal wrapper with a wheel or trackpad. Element scroll events do not cross the shadow boundary, so the window capture listener misses them and the old target or insertion marker remains until another pointer sample or release.
- evidence: read
- severity: medium
- size: function
- cause: geometry refresh listens only on the window
- confidence: sure

## Hiding a source ancestor still lets its descendant escape by drop
- where: src/dnd/DragEngine/accept/check.ts:35 (checkAccept)
- scenario: Begin dragging a pane inside a visible nested group, hide that group through the store, then release the pane over another visible zone. The pane's own lifecycle remains visible and the engine checks only its own lifecycle, so it can be moved out of the hidden subtree. Destination eligibility already checks visibility through the entire branch.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: source visibility ignores ancestors
- confidence: likely

## Structural hover can run a full custom strategy layout on every pointer sample
- where: src/dnd/DragEngine/accept/prospective.ts:153 (projectedWrapItems)
- scenario: Split a pane in a hosted custom floating strategy whose float hook owns position through state and uses release without replace. For a pane without explicit or measured size, floatWrapProjection obtains the size by running strategy.layout over the parent's children. A destination acceptPolicy or canAccept causes this work on every pointer sample over the split edge. A strategy can legitimately do superlinear layout work even when its admission hook is constant time.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: hover projection measures wrapper size by rerunning full layout
- confidence: sure

## Existing-stack drops skip order-sensitive strategy admission on same-parent moves
- where: src/dnd/DragEngine/accept/check.ts:252 (checkTargetPolicy)
- scenario: Register a stack target with a stack intent onto another tab and a strategy under the stack ID whose canAccept requires a given tab at the head of the order. Dropping that head tab onto its sibling appends it through stackNodes. This path skips canAccept because the intent neither inserts explicitly nor wraps, although the equivalent ordinary reorder consults it.
- evidence: read
- severity: medium
- size: line
- cause: same-parent strategy gate omits stack joins
- confidence: sure

## Auto-scroll can change layout coordinates without notifying drag subscribers
- where: src/dnd/DragEngine/engine.ts:325 (sample)
- scenario: A headless target's scroll.by advances its content while the cursor stays near its edge. Its resolver keeps returning the same insertion seam for several frames. The engine resamples and schedules the next scroll step, but withHover suppresses emission because the screen cursor and candidate are unchanged. A preview subscriber that maps the last cursor into scrolled content keeps the old point even as the content moves.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/hover.ts
- size: function
- cause: geometry-only invalidation is limited to explicit refresh requests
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
