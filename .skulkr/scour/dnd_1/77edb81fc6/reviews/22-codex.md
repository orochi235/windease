## Redirected stack and split drops bypass the hovered target's acceptance vetoes
- where: src/dnd/DragEngine/accept/check.ts:41 (checkAccept)
- scenario: A registered child container reports a split onto itself while it has lock.accept or config.accepts=false and its enclosing container accepts. The intent redirects targetId to the enclosing container before either veto is checked. The child can be split through a drop on its own registered surface even though that surface refuses drops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redirected policy lookup preserves only the hovered callback
- confidence: sure

## A drop can proceed after a transaction listener changes config to refuse it
- where: src/dnd/DragEngine/commit/drop.ts:69 (commitDrop)
- scenario: A host handles transaction.begin for stackNodes to update the target parent's config to accepts=false, for example when recording the start of a layout edit also closes the area to incoming items. The last engine acceptance check has already passed. The plain stack path calls stackNodes, whose post-begin guards enforce store locks but do not read DnD config, and still moves the tab. The dock-into-existing-stack path checks the live DnD policy inside its transaction.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: design
- cause: acceptance recheck outside the mutation transaction
- confidence: sure

## Wrapper acceptance can take quadratic time on colliding pane IDs
- where: src/dnd/DragEngine/accept/prospective.ts:137 (projectedWrapItems)
- scenario: A drop target uses accepts.max or canAccept. When splitting a pane whose ID has a collision with the generated synthetic wrapper ID, each retry scans the entire child order. A host with IDs such as pane:wrap, pane:wrap:, and further suffixes can make the projection quadratic on every pointermove. The synthetic ID only needs to distinguish the wrapper from existing items.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated linear scans for synthetic ID allocation
- confidence: sure

## A hidden pane can start an active drag
- where: src/dnd/DragEngine/engine.ts:190 (tryBegin)
- scenario: A custom host calls tryBegin after a queued press reaches its drag handler, but the app has hidden the pane in the meantime. The pane still has membership, so tryBegin publishes an active drag and blocks other drags even though checkAccept rejects that source on every target. Starting the gesture should refuse the hidden source.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag start ignores source lifecycle
- confidence: sure

## Wrapper acceptance sees the wrong child order around a pin
- where: src/dnd/DragEngine/accept/prospective.ts:146 (projectedWrapItems)
- scenario: In order [source, pinned, onto, other] with pinned held at index 1, split source onto onto. The projection inserts the wrapper at index 2 and then removes the originals, leaving [wrapper, pinned, other]. The store performs a final restoreWrappedSlot and counts one surviving child before the onto slot. Index 1 is still pinned, so the wrapper lands at index 2 and the final order is [other, pinned, wrapper]. An order-sensitive acceptPolicy evaluates the wrong layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection omits final wrapper placement for unpinned targets
- confidence: sure

## Wrapper acceptance omits the sizing hints the wrapper inherits
- where: src/dnd/DragEngine/accept/prospective.ts:172 (projectedWrapItems)
- scenario: In a custom bounded layout, canAccept sums each child's minSize to determine whether the prospective order fits. Splitting onto a pane with a minimum height supplies a placeholder with placement only. The policy approves using a smaller minimum than the real wrapper, whose minSize comes from replacementSizingHints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete wrapper layout item
- confidence: sure

## An overflow ancestor can incorrectly exclude a visible positioned drop target
- where: src/dnd/DragController.ts:131 (targetBounds)
- scenario: An absolutely positioned target is inside a static overflow:hidden wrapper, but its containing block is a positioned ancestor outside that wrapper. Its box can paint outside the wrapper. The hit bounds intersect the wrapper's client rect anyway, so dragging over the visible protruding part skips the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipping walk ignores absolute-position containing blocks
- confidence: sure

## A docking drop can overwrite the host's synchronous tab selection
- where: src/dnd/DragEngine/commit/drop.ts:62 (commitDrop)
- scenario: In a tear-enabled stack, a node.moved listener selects a different tab when a floating pane docks, for example to keep the current editor visible. dockNode emits the move before returning. The unconditional setActiveChild then selects the dropped tab over the host's choice. The existing-stack store path uses a selection guard for the same arrival. If the listener immediately moves the new tab away, setActiveChild throws after the dock has already mutated the store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional post-move selection
- confidence: sure

## A late tear geometry failure escapes the drop error handler
- where: src/dnd/DragEngine/commit/tear.ts:19 (dropTear)
- scenario: A host supplies a frame or contentPoint callback backed by a view that can be torn down synchronously, and the callback throws once its view is gone. If the view goes away after release acceptance, the commit calls the callback again before entering its try block. The error propagates through Gesture.release to the host, whereas the same geometry error during release sampling is handled as a rejected drag.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: unguarded geometry read during commit
- confidence: likely

## Ordinary in-parent inserts skip strategy checks even when order affects fit
- where: src/dnd/DragEngine/accept/check.ts:213 (checkTargetPolicy)
- scenario: A custom strategy for a two-column tray accepts only orders in which a wide pane starts a new row, and its drop resolver returns an insert seam. Dragging the wide pane after a single narrow pane in the same tray changes its prospective packing and fails canAccept if called. The withinParent check skips it and lets the reorder through. The same bad arrangement involving a pane arriving from another tray is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-parent shortcut assumes admission depends only on child count
- confidence: sure

## DragController performs DOM I/O outside a DOM adapter file
- where: src/dnd/DragController.ts:63 (rectOf)
- scenario: A host registers a drop target and runs a hover sample through DragController. Code under src/dnd/ directly calls getBoundingClientRect, getComputedStyle, and writes scroll offsets and data attributes. Those reads and writes belong in a DOM adapter under the review's core boundary.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM host implemented in a non-adapter module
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
<!-- done: 11 findings, files read: 8 -->
