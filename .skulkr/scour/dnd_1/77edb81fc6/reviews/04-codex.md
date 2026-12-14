## Adding a policy layer removes scroll clipping from a drop target
- where: src/dnd/DragController.ts:179 (registerDropTarget)
- scenario: Register an element taller than its scroll wrapper with scrollEl, then register the same element and ID again to supply only acceptPolicy (for example with useDropTarget). Move over the part of the element outside the viewport. The later layer wins with its unclipped bounds, even though the earlier layer's scroll registration is still active, so the clipped part can claim and accept the drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: bounds closure captures only the latest layer's scroller
- confidence: sure

## Window safety listeners miss gestures in a same-origin iframe
- where: src/dnd/DragController.ts:276 (bindWindowUp)
- scenario: Render the drag UI into a same-origin iframe using a React portal and start a drag with pointer capture. If capture is lost and the pointer is released elsewhere inside that iframe, its pointerup never reaches the module's outer window, leaving the drag active and blocking the next one. Escape inside the iframe also misses the controller's listener.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts, src/react/dnd/pointerDrag.ts
- size: design
- cause: listeners use global window instead of the gesture's window
- confidence: sure

## Acceptance policies see stale pin indices for the moved node
- where: src/dnd/DragEngine/accept/prospective.ts:48 (prospectiveItems)
- scenario: Drag a pinned child to a different slot, or into a container with allowsPinning false. The policy receives the child's old placement.pinned even though moveNode settles it to the new index or clears it, respectively. A policy that refuses pinned arrivals can therefore refuse an arrival that would be unpinned.
- evidence: read
- severity: low
- size: function
- cause: projected order changes without projecting pin settlement
- confidence: sure

## Docking onto an existing tab can dissolve the destination before activation
- where: src/dnd/DragEngine/commit/drop.ts:55 (commitDrop)
- scenario: An autoUnsplit tear-enabled stack has one tab, an autoPrune desktop group with one child. Stack-drop that child onto the desktop tab, using a tab-band target. The docking branch moves the child into the stack. The empty desktop is pruned and the stack automatically unsplits, lifting the moved child to the outer parent. setActiveChild then throws because the stack is gone, leaving the move and both removals committed. The regular stackNodes path detects this configuration before moving anything.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts, src/store/wrap.ts
- size: function
- cause: docking bypasses the existing-stack coalescence preflight
- confidence: sure

## Tear acceptance lays out the source stack on every pointer sample
- where: src/dnd/DragEngine/accept/check.ts:63 (checkAccept)
- scenario: Drag a tab from a large stack with no tearSize onto its floating ancestor with only a few direct children. Every hover sample rebuilds and lays out the source stack's entire tab list, including tab channels, to predict the tear size. This work scales with the source stack even when the destination has no acceptance callback, and runs even when its config says accepts: false. Destination acceptance should stay bounded by its prospective items per sample.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: unconditionally recomputing source layout during tear acceptance
- confidence: sure

## Controlled insertions advertise docking but only deliver an order change
- where: src/dnd/DragEngine/commit/drop.ts:99 (commitDrop)
- scenario: Tear a tab out to a floating container, then drag it back into a tear-enabled stack whose host uses onChildOrderChange. The hover policy sees restored preferredSize and cleared floating and sizeRecord keys. The drop only sends an order callback. If the host commits the requested move as documented, the tab still carries the floating keys and torn size. The hover should either refuse this operation as it does other unsupported controlled drops or the controlled path should carry the dock cleanup through to commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/controlledOrder.ts
- size: design
- cause: ordinary dock uses a specialized projection but falls through to order-only control
- confidence: sure

## Scroll clipping treats the scrollbar and border as visible target area
- where: src/dnd/DragController.ts:68 (targetBounds)
- scenario: A tall drop target sits inside a bordered overflow:auto wrapper on a desktop with a classic vertical scrollbar. With a drop target extending under the scrollbar, such as a wide grid that also overflows horizontally, hover and release over the scrollbar track. Intersecting with the wrapper's border-box still gives the clipped child a hit there. The hit should be limited to the wrapper's client viewport.
- evidence: read
- severity: low
- size: function
- cause: viewport clipping uses the wrapper's bounding client rect without accounting for borders or scrollbars
- confidence: sure

## DOM measurement and mutation live outside the adapter files
- where: src/dnd/DragController.ts:60 (rectOf), src/dnd/DragController.ts:256 (reflectHover)
- scenario: The root entry point exports DragController from a core path. A registered target makes hover sampling call getBoundingClientRect, and an accepted or rejected hover writes element attributes from the same file. The engine can run headlessly, but this code violates the audit's DOM boundary for non-React files outside *-dom.ts adapters.
- evidence: read
- severity: low
- fix: src/index.ts, src/react/index.ts, src/react/dnd/DragProvider.tsx
- size: design
- cause: DOM host is implemented in a non-adapter file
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
