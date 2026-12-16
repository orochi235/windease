## An insert uses the old child-order index after commit-time admission checks the new one
- where: src/dnd/DragEngine/commit/drop.ts:113 (commitDrop)
- scenario: Drag into a destination with visible children A and B at seam 1. A transaction.begin listener hides A. The commit-time policy checks the new list with the source after B, since seam 1 now comes after B, but moveNode still receives the old child-order index 1 and inserts before B. The policy and commit should use the same landing order.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: order index computed before transaction observers run
- confidence: sure

## A control registered during transaction.begin is bypassed by the pending insert
- where: src/dnd/DragEngine/commit/drop.ts:124 (commitDrop)
- scenario: During an ordinary cross-container insert, the host registers an order control for the destination from a moveNode transaction.begin listener. The initial commitControlled call has already decided to write directly. The later admit check permits ordinary inserts into controlled parents, so the store changes childOrder without calling the newly registered control.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: dispatch path selected before the last admission check
- confidence: sure

## Removing the offered target during transaction.begin can still commit the drop
- where: src/dnd/DragEngine/engine.ts:434 (commitDrop)
- scenario: Release an accepted cross-container insert, then dispose the destination's drop registration from a transaction.begin listener while leaving the destination node mounted. The store invokes admit after the listener, but live checks only the active gesture and checkAccept can accept an unregistered container. With the controller's frame scheduler the queued resample has yet to run. The node moves into a destination that withdrew its offer.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: commit-time guard drops the offered registration identity
- confidence: sure

## A visible child can still be dropped after its source branch is hidden
- where: src/dnd/DragEngine/accept/check.ts:36 (checkAccept)
- scenario: Start dragging a panel from a visible nested group, then hide the group while the gesture stays active. Hiding the group leaves the panel's own lifecycle visible. The release still accepts the panel and moves it into another zone, making a child from the closed branch reappear. Destination branches receive the ancestor visibility check that the source branch omits.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: source visibility check stops at the dragged node
- confidence: sure

## Page admission can predict a different page than the arrival hook writes
- where: src/dnd/DragEngine/accept/prospective.ts:117 (prospectiveItems)
- scenario: On page 2 of an assigned pager with no explicit page count, drag the only child out of an autoPrune group on page 2 and onto the pager itself. The prospective list removes the group before computing the arrival page, so it predicts page 0. The attached host's land hook runs before the empty group is pruned, counts its page 2, and writes page 2 to the arrival. A policy that checks the predicted page can reject a drop that would land on its required page.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/layout/page.ts
- size: function
- cause: admission and the land hook count residents at different points in departure settlement
- confidence: sure

## A drop can skip docking when the destination enables tear at transaction start
- where: src/dnd/DragEngine/commit/drop.ts:114 (commitDrop)
- scenario: Drag a floating desktop pane into a stack with tear initially disabled. A moveNode transaction.begin listener enables tear on that stack. The final policy sees the dock projection with float keys cleared and the previous preferred size restored, but the selected plain move path keeps that metadata. The policy can approve a docking result that the store never applies.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: docking dispatch uses the old configuration while admission uses the new one
- confidence: sure

## A remembered scroller can keep moving inside a hidden branch
- where: src/dnd/DragEngine/engine.ts:355 (autoScroll)
- scenario: Edge-scroll a registered nested target, then hide its enclosing group while the target's host and geometry remain registered. The next hit-test skips the hidden branch, but autoScroll falls back to the remembered target and tests only its own lifecycle. It keeps scrolling the closed branch and scheduling frames until the scroller stops reporting movement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: remembered scroller bypasses ancestor visibility checks
- confidence: sure

## Tear admission scans the whole source stack on every pointer sample
- where: src/dnd/DragEngine/commit/tear.ts:120 (tearSizeReader)
- scenario: Drag a tab from a large stacked workspace into its floating ancestor with no tearSize. The destination can have just the stack and the arriving panel, but each pointer sample traverses every source tab, builds measurement and collapse arrays, and compares them with the cache even when its body size is unchanged. The admission work grows with the source stack independently of the destination items.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: cache validation rebuilds unrelated source layout inputs on the acceptance hot path
- confidence: sure

## Default-window drags also hit-test targets measured in iframe coordinates
- where: src/dnd/DragController.ts:306 (dragDocument)
- scenario: Register targets from the main document and a same-origin iframe on one controller, then call tryBegin without targetWindow from the main document. The release listener defaults to the main window, but dragDocument remains undefined. The iframe's client rect is treated as if it were in the main viewport and can win the hit-test for a pointer nowhere near the iframe.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document filtering and listener binding resolve different default windows
- confidence: sure

## Shadow-root scrolling leaves a stationary hover stale
- where: src/dnd/DragController.ts:575 (bindWindowScroll)
- scenario: Register a target inside a shadow root and scroll its enclosing element with a wheel or a script while holding a drag still. The element scroll event stays inside the shadow root, so the listener on window never refreshes the offer. The insertion preview or target highlight keeps using the old geometry until another pointer sample or release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll refresh listens only on window
- confidence: sure

## Same-parent admission reports that the dragged child departed to collapse policies
- where: src/dnd/DragEngine/accept/prospective.ts:74 (prospectiveItems)
- scenario: Reorder a panel beside an empty tool group in the same strip. A collapse policy that reads the parent's childOrder through getNode to keep the tool group open when the strip contains that panel sees the dragged panel removed. Admission evaluates a collapsed tool group even though the committed reorder leaves both children in the strip and its layout keeps the group open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the exclusion set used to place the source is also exposed as the projected tree
- confidence: sure

## The drag controller keeps browser access outside the designated DOM adapter paths
- where: src/dnd/DragController.ts:65 (rectOf)
- scenario: Register a drop element and sample the pointer. The controller measures it with getBoundingClientRect and computes ancestor clipping with getComputedStyle in src/dnd/DragController.ts, outside the audit's designated React and *-dom.ts adapter paths. The same file writes hover attributes and binds window listeners. The browser implementation can live in a DOM adapter behind the existing controller export.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: browser adapter implementation is stored under a core path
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
