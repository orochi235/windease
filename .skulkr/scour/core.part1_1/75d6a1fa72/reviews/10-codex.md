## Clip-box code reads the DOM outside the adapter boundary
- where: src/clip-box.ts:22 (bodyClips), src/clip-box.ts:61 (clipsAway), src/clip-box.ts:97 (pointInVisibleBox)
- scenario: ContainerHost.observePointer calls pointInVisibleBox on a pane inside an overflow container. The core-path module directly reads the owner document, computed style and client geometry and tests against HTMLElement. DragController also uses its bodyClips DOM reader.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/container-host/dom.ts, src/react/workspace-measure.ts, src/react/clip-box.test.ts
- size: function
- cause: DOM clipping helper outside the adapter boundary
- confidence: sure

## A controlled drag can undo a resize that came from the application
- where: src/drag-log.ts:86 (watchAnswers)
- scenario: A Panel onPlacementChange debounces or declines a seam proposal. Before its answer, the app independently updates the pane's size through store.patchPlacement or a placement prop. The first event touching size is recorded as the owner's answer even if the app never accepted the proposal. Cancel then restores the size from before the gesture and erases the independent edit.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/presets/Panel.tsx
- size: design
- cause: owner responses inferred from unrelated placement events
- confidence: sure

## An unanswered placement proposal keeps listening after the control goes away
- where: src/drag-log.ts:77 (watchAnswers)
- scenario: An owner declines a resize proposal, then the host or its placement control is disposed while the pane remains registered in a shared Store. The store retains both listeners and the pending patch until the pane unregisters or one of its proposed keys changes. A later independent edit can settle an offer from a control that no longer exists.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts, src/container-host/wire.ts
- size: design
- cause: no disposal tied to the placement control
- confidence: sure

## Changing a pane from controlled to uncontrolled during a gesture can leave its resize behind on cancel
- where: src/drag-log.ts:223 (chain)
- scenario: A seam moves a pane from a fixed width of 100 to 120 through onPlacementChange. The owner applies 120 and releases control. The next step starts from 120 and directly writes 140. The merged record retains the old handoffs. On cancel putBack compares 140 with the old answer of 120 and treats the directly written width as an app edit, leaving 140 instead of restoring 100.
- evidence: read
- severity: low
- size: function
- cause: stale controlled offers survive a direct write
- confidence: sure

## Pointer observation treats content hidden by CSS as hittable
- where: src/clip-box.ts:62 (clipsAway)
- scenario: A pointer-aware container sits inside a sized ancestor. The app applies content-visibility: hidden to that ancestor while the pointer is resting over the container. ContainerHost.observePointer rechecks the stored pointer against the CSS boxes. An ancestor with content-visibility: hidden only contributes a clipping rectangle, so a descendant that still reports a box inside that rectangle is treated as visible even though it cannot paint. DragController.eachClip rejects the same ancestor outright.
- evidence: read
- severity: low
- size: line
- cause: hidden content treated as ordinary paint containment
- confidence: likely

## A projected promotion can lose the floating slot that the real unsplit preserves
- where: src/drop-departure.ts:130 (projectPromotion)
- scenario: A custom float layout gives panes with no explicit coordinates an ID-dependent default position and implements hasImplicitPosition and place. An autoUnsplit group at its implicit position loses a child. The promoted survivor has a different default position. The real slot transfer detects that after arranging the survivor and writes explicit coordinates for the group's old position. The departure projection drops the implicit position proposal unconditionally, so focus layout and collapse policies can see a survivor at its own default position.
- evidence: read
- severity: low
- size: function
- cause: missing post-replacement float position correction
- confidence: likely

## A slow or declining placement owner makes drag work grow with each distinct resize proposal
- where: src/drag-log.ts:191 (chain)
- scenario: A controlled strip pane defers its placement updates until the user finishes resizing, while the user slowly drags the seam through distinct widths. Every distinct unanswered width stays in the handoff array. Each new sample searches the accumulated widths and copies the array, so memory grows with distinct samples and the cumulative comparison work is quadratic for that run of samples.
- evidence: read
- severity: low
- size: design
- cause: unbounded linear history of unanswered offers
- confidence: sure

## Files read

src/child-sort.ts
src/clip-box.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts

<!-- done: 7 findings, files read: 8 -->
