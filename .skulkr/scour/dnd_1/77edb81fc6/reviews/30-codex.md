## Detached shadow roots keep their scroll listeners until the drag ends
- where: src/dnd/DragController.ts:610 (bindWindowScroll)
- scenario: A drag stays active while a virtualized target repeatedly replaces its shadow host. Each measured host adds its shadow root to the per-drag Set. Unregistering the target leaves the root and its capture listener in the Set, retaining the detached tree until release. Removing the last registration using a root should release its listener.
- evidence: read
- severity: low
- size: function
- cause: shadow scroll listeners have drag lifetime only
- confidence: sure

## An ordinary inline ancestor can erase a visible drop target's hit area
- where: src/dnd/DragController.ts:148 (targetBounds)
- scenario: A flow-mode inline-block target sits inside a non-replaced inline span styled with overflow hidden. The span paints no overflow clip and has zero client width and height. The controller intersects the target with that empty client viewport and discards it, so a visible target cannot receive drops.
- evidence: read
- severity: low
- size: function
- cause: overflow style treated as a clip on elements without a clipping box
- confidence: sure

## A cross-parent drop can commit after its target stops supplying geometry
- where: src/dnd/DragEngine/engine.ts:458 (commitDrop)
- scenario: A target is registered with a live element reader or a headless present callback. A moveNode transaction.begin listener unmounts the element or makes present return false while leaving the registration installed. The merged target object retains its identity, so the second admission check still passes and the drop moves the pane into a target that has disappeared.
- evidence: read
- severity: medium
- size: function
- cause: commit liveness compares registration identity without checking availability
- confidence: sure

## Unmounting the latest controlled-order registration leaves an earlier owner disconnected
- where: src/dnd/DragEngine/engine.ts:171 (registerOrderControl)
- scenario: Two mounted Container views of one parent each register onChildOrderChange with the shared controller. The latest takes precedence. Removing that view deletes the map entry entirely, so a subsequent drag mutates the store directly while the earlier view remains mounted and expects an order proposal.
- evidence: read
- severity: medium
- size: function
- cause: latest registration overwrites the still-live previous registration
- confidence: sure

## A retained collapse drag can answer for a different source than its own ids
- where: src/dnd/DragEngine/engine.ts:265 (tryBegin)
- scenario: A headless host retains the CollapseDrag it passed to a ContainerHost for pane A. A ends and pane B hovers the target before the retained value is replaced. Calling accepts on A's object for that target checks B's current candidate and B's id, so the object can name A in ids while reporting B's acceptance. A finished drag's object should stop consulting later gestures.
- evidence: read
- severity: low
- size: function
- cause: per-drag callback reads the current gesture's candidate and source
- confidence: sure

## Cross-parent acceptance projects the new list but gives collapse policies the old destination order
- where: src/dnd/DragEngine/accept/prospective.ts:68 (prospectiveItems)
- scenario: A destination contains one empty group and accepts an arriving pane. Its collapsePolicy collapses that empty group when its parent has another child, using getNode(parentId). Acceptance passes two items to canAccept while the collapse policy still sees the destination's one-child order. An extent-sensitive acceptance policy can therefore refuse a drop that fits once the empty group collapses.
- evidence: read
- severity: medium
- size: function
- cause: projected destination record installed for reorders only
- confidence: sure

## Tear admission scans the entire source stack on every pointer sample
- where: src/dnd/DragEngine/commit/tear.ts:121 (tearSizeReader)
- scenario: Tear a tab from a stack with hundreds of tabs onto its floating ancestor with one resident child and no tearSize. Each hover walks all the source tabs, builds visible, measured and collapsed arrays, and compares them with the cache before it can call the destination's canAccept on two items. The layout cache only saves the final layout invocation. The admission path should avoid work proportional to the source stack on unchanged samples.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: tear size cache validates by rebuilding source inputs on every read
- confidence: sure

## A cell drop can dissolve its destination and discard the cell it promised
- where: src/dnd/DragEngine/accept/intent.ts:23 (checkIntent)
- scenario: An autoUnsplit grid contains one autoPrune group holding the source pane. Drop the pane into a cell of the enclosing grid. The move first writes the chosen cell. Departure then prunes the emptied group, leaving the pane alone in the grid, and automatic unsplit lifts it to the grandparent with the grid's old placement. The accepted cell drop should preserve the grid and its cell or be refused before any mutation.
- evidence: read
- severity: medium
- size: function
- cause: cell admission ignores destination coalescence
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
