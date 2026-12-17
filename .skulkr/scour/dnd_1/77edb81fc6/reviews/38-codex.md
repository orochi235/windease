## Same-parent cell drops and controlled inserts can commit after the target disappears
- where: src/dnd/DragEngine/commit/drop.ts:110 (commitDrop, also line 133)
- scenario: A host hides or detaches the target in response to the accepted hover emitted by the release sample. A layered DOM target stays registered but its effective `present()` now returns false. Gesture permission rechecks the registration identity and store policies, then a same-parent cell drop patches placement or a controlled insert calls the host's order callback. The release should be abandoned, as it is for ordinary uncontrolled inserts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early commit branches skip release liveness validation
- confidence: sure

## Redirected stack admission presents pins in the wrong slots after a direct child leaves
- where: src/dnd/DragEngine/accept/prospective.ts:51 (prospectiveItems)
- scenario: An outer target has child order [dragged panel, nested stack, pinned panel, spare panel], with the pinned panel holding slot 2. Its resolver offers a stack drop onto a tab in the nested stack. The outer accept policy sees [nested stack, pinned panel, spare panel] with the pin at 1, while the store's departure settlement would keep the pin at slot 2 and produce [nested stack, spare panel, pinned panel]. An outer policy using the order or pin can refuse a valid drop or admit the wrong arrangement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source removed before the pin-preserving departure step
- confidence: sure

## Wrapped stacks lose their configured tear size
- where: src/dnd/DragEngine/commit/tear.ts:114 (tearSizeReader)
- scenario: A host registers `floatingStrategy(stackStrategy)` and configures the stack through the floating wrapper's supported `inner` bag, including `tear: 'float'` and `tearSize: { w: 240, h: 160 }`. The engine recognizes the effective stack but reads the tear settings from the floating wrapper's outer bag. With only inner settings the drag never tears. If the host also enables tear on the outer bag, it tears at the measured body size instead of the inner stack's explicit size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: tear settings are read from the wrapper's config rather than the effective stack's options
- confidence: sure

## Unregistering a drop target leaves its shadow-root scroll listener installed
- where: src/dnd/DragController.ts:664 (bindWindowScroll)
- scenario: During a drag, unmount a drop target inside a still-connected shadow host, or move it to another connected host. Its old shadow root keeps its captured scroll listener even when there are no remaining registered targets or scrollers there. Scrolling the former root still requests drag geometry work, and repeatedly retargeting across connected hosts retains all of those listeners until the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow scroll listeners track roots for the full drag without tracking registration removal
- confidence: sure

## An offer can commit the intent of a drop-target layer that became unavailable
- where: src/dnd/DragEngine/engine.ts:489 (commitDrop)
- scenario: A target has two registered DOM layers. The top layer resolves a stack intent, while the lower layer only resolves insertions. An on-hover subscriber hides the top element during the release sample. The merged target keeps its identity and still reports present through the lower layer, so the release keeps the top layer's stack intent while reading the lower layer's policy. The drag can create a stack that the remaining layer never offered.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: design
- cause: release validation tracks the merged target identity without tracking which layer resolved the offer
- confidence: sure

## Stack drop can apply stale float cleanup after the wrapper ID callback changes its destination
- where: src/dnd/DragEngine/commit/drop.ts:60 (commitDrop)
- scenario: A desktop pane is dropped with a stack intent supplied by an outer registered target. The onto pane initially requires a new tear-enabled stack, and no admission policy has needed to reserve a wrapper ID yet. The host's ID callback reparents the onto pane to an existing ordinary stack under that same outer target. Admission now checks a join into the ordinary stack, but commit passes the already chosen desktop dock strategy into `dropStack`, which also joins the existing stack. This clears the desktop position and associated metadata even though the rechecked destination has no tear setting and admission never evaluated that cleanup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: docking strategy chosen before a callback independently of the destination checked afterward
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

<!-- done: 6 findings, files read: 8 -->
