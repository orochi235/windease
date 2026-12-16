## Release can commit to a drop target removed during transaction begin
- where: src/dnd/DragEngine/engine.ts:434 (commitDrop)
- scenario: An ordinary cross-container drop reaches transaction.begin and a subscriber disposes the target registration, for example when closing or replacing its view while retaining its store node. The release's initial registration check has passed, and the later admission check only verifies that the gesture is still active. The source moves into the unregistered container and can bypass the policy that belonged to the removed registration. The drop should be refused when its offer disappears.
- evidence: read
- severity: medium
- size: function
- cause: commit liveness omits the offered registration
- confidence: sure

## Admission and commit use different child-order slots after a synchronous destination edit
- where: src/dnd/DragEngine/commit/drop.ts:113 (commitDrop)
- scenario: A cross-container drop asks for visible seam 1 in a destination holding A and B. A move transaction.begin subscriber hides A. Live acceptance now projects seam 1 after visible B, but moveNode still receives the child-order index computed before A was hidden, placing the source before B. An order-sensitive canAccept can approve an order the drop never produces.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/options.ts
- size: design
- cause: insertion index captured before the last admission check
- confidence: sure

## An off-edge drag keeps scrolling a target below a hidden ancestor
- where: src/dnd/DragEngine/engine.ts:357 (autoScroll)
- scenario: Start edge scrolling an inner container, move the pointer just beyond its edge, and hide its enclosing store node while the host still supplies the inner scroll bounds. Hit testing drops the whole branch, but the remembered inner scroller still receives scroll steps because its own lifecycle stays visible. It should stop receiving scroll steps when the branch becomes ineligible.
- evidence: read
- severity: medium
- size: function
- cause: scroll fallback checks only the individual node lifecycle
- confidence: sure

## A drag can continue from inside a hidden source branch
- where: src/dnd/DragEngine/accept/check.ts:36 (checkAccept)
- scenario: While dragging a visible tab, hide its enclosing group without unregistering the tab. The tab's own lifecycle remains visible, so a release over another container can move it out of the hidden group. The engine already treats descendants of hidden destinations as unavailable and should reject a drag whose source has disappeared for the same reason.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: source visibility uses local lifecycle instead of branch visibility
- confidence: sure

## Default-window drags can hit targets in another document
- where: src/dnd/DragController.ts:306 (dragDocument)
- scenario: Register targets from the main document and a same-origin iframe on one controller and call tryBegin with a pointer id and cursor while omitting targetWindow. Window listeners default to the main window, but dragDocument is undefined and the iframe registration is measured in iframe-local coordinates. At an overlapping numeric point it can claim a main-document drop. Target geometry and listeners should use the same effective window.
- evidence: read
- severity: medium
- size: function
- cause: default window is applied to listeners only
- confidence: sure

## Enabling docking during transaction begin leaves a float's metadata on the incoming tab
- where: src/dnd/DragEngine/commit/drop.ts:114 (commitDrop)
- scenario: Drag a floated pane into a stack that initially has tearing disabled. A moveNode transaction.begin listener enables tear: 'float' on the stack. The live accept check projects docking and can approve based on the cleared float keys or restored preferred size. Commit remains on the ordinary moveNode path selected before the listener and leaves those keys and the floating size on the tab. Commit should use the same docking operation it just admitted, or refuse the now-changed operation.
- evidence: read
- severity: medium
- size: function
- cause: transfer mode selected before live admission
- confidence: sure

## Same-stack append skips the strategy check that ordinary append runs
- where: src/dnd/DragEngine/accept/check.ts:249 (checkTargetPolicy)
- scenario: Use a custom strategy registered under 'stack' whose canAccept requires a particular tab to remain first. Drag that first tab onto a sibling, with a resolver returning stack. The store appends the dragged tab to the existing stack, but admission skips canAccept. An implicit insert into the same stack would project the same append and be rejected.
- evidence: read
- severity: medium
- size: line
- cause: same-parent stack joins excluded from strategy admission
- confidence: sure

## The collapse drag can report acceptance for a point whose actual intent rejects
- where: src/dnd/DragEngine/engine.ts:263 (tryBegin)
- scenario: A registered target's resolver returns reject over its reserved header and an insertion elsewhere. Sample the header. The hover is rejected, while collapseDrag().accepts(targetId) runs a generic append check and returns true, so a collapse policy can expand an empty container over that rejected point. The target under the sampled pointer should answer using its resolved offer.
- evidence: read
- severity: medium
- size: function
- cause: collapse admission omits the registered point resolver
- confidence: sure

## Release can switch to a different pointer sample supplied by a hover subscriber
- where: src/dnd/DragEngine/engine.ts:399 (drop)
- scenario: With the default synchronous headless scheduler, call drop with a point over A. A subscriber handling that release hover forwards an updated cursor over B via updateHoverByPoint. The nested sample arms B, and drop reads that new offer and commits to B. An explicit release point should commit its own offer or abort when superseded.
- evidence: read
- severity: medium
- size: function
- cause: release validates gesture identity without validating sample identity
- confidence: sure

## A detached overlay registration masks an older attached drop target
- where: src/dnd/DragController.ts:395 (registerDropTarget)
- scenario: Layer a temporary overlay element over an existing registration for the same node. Remove the overlay element from the DOM before disposing its registration. It still reports present, so the merged target chooses its empty geometry and the attached registration stops accepting drops. The controller should fall back to the attached layer while the newer one cannot supply element geometry.
- evidence: read
- severity: medium
- size: function
- cause: element presence accepts detached element references
- confidence: sure

## Manual scrolling inside a shadow root leaves stationary drag geometry stale
- where: src/dnd/DragController.ts:584 (bindWindowScroll)
- scenario: During a drag over a scrollable component inside a shadow root, use the wheel without moving the pointer. The element's scroll event stays inside the shadow tree, so the window capture listener never resamples. The hover and drop indicator stay on the old geometry until another pointer sample or release.
- evidence: read
- severity: medium
- size: function
- cause: geometry refresh listens outside the scroll event's propagation scope
- confidence: sure

## A collapse policy that reads the parent makes prospective acceptance quadratic
- where: src/dnd/DragEngine/accept/prospective.ts:74 (prospectiveItems)
- scenario: Drop into a container with many empty groups and an acceptPolicy or strategy canAccept. A collapse policy calls its documented getNode(parentId) to read the parent's config for each group. The departure projection scans that parent's entire childOrder for each read, and may also rebuild it when the drop promotes a survivor. This repeats for every empty group on every sample, exceeding the O(items) acceptance budget.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: projected parent records recomputed for each child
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
