## Fast drop previews use collapse extents from the current child order
- where: src/container-host/compute.ts:137 (compute)
- scenario: In a one-column grid with no pins, use a collapse policy that returns null when an empty utility pane is first in its parent's childOrder and returns an extent of 24 otherwise, reading the parent via getNode. Preview inserting a pane from a different root at slot zero. The fast hook receives the utility pane's ordinary open item, so its new row gets a normal height. The full preview projection and the committed layout see it in slot one and hold its row at 24.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fast preview uses unprojected collapse inputs
- confidence: sure

## A captured pointer can feed a layout after leaving its rotated box
- where: src/container-host/dom.ts:258 (observePointer)
- scenario: Turn a pane that hosts a pointer-aware container, then drag an AffordanceHandle inside it, which captures the pointer. Move into a corner of the container's screen bounding rectangle outside the rotated container itself. Capture keeps sending moves to the handle and suppresses the normal leave boundary. The observer accepts the corner and forwards an inverse-transformed point outside the local box. The documented pointer input should be absent once the pointer is outside.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: axis-aligned screen bounds used for transformed containment
- confidence: sure

## A natural-size observer can assign an old measurement to a replacement child
- where: src/container-host/dom.ts:139 (observeNatural)
- scenario: A ResizeObserver batch has entries for two observed pane elements. A host subscriber reacting to the first pane's new measurement reuses the second element for another child, calls observeNatural for that new ID, and changes the content. When the loop reaches the second entry it looks up the new registration and publishes the already-captured height of the old child under the new ID. It should wait for an entry from the new registration. A later ResizeObserver delivery can correct the first wrong layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable registrations consulted after a synchronous notification
- confidence: sure

## Inherited styling can change unwrapped width without triggering a measurement
- where: src/container-host/dom.ts:208 (observeNatural)
- scenario: Under a fixed pixel width or maxSize cap, render a single line of text with fixed line-height in a max-content measurement box. Toggle a theme class on an ancestor above the pane shell to use a heavier face of an already loaded font. When the line still fits, neither observed box changes dimensions, and the ancestor mutation is outside both MutationObservers. naturalSize keeps the old unwrapped width even though the new text metrics would give a different width when a sizing constraint is lifted.
- evidence: read
- severity: low
- fix:
- size: design
- cause: intrinsic width changes outside observed DOM mutations and box resizes
- confidence: sure

## Preview insertion data can throw when it carries custom metadata
- where: src/container-host/inputs.ts:94 (setPreview)
- scenario: A custom strategy uses a callable field in a synthetic incoming LayoutItem's meta, for example a function that maps the current viewport to a preferred width. Passing this item directly in host.setPreview typechecks under the documented custom meta bag. structuredClone throws DataCloneError before the strategy sees the preview. The synthetic item does not enter the store or a snapshot.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: preview input imposes an undeclared structured-clone constraint
- confidence: sure

## A second pointer can clear the first pointer's layout input
- where: src/container-host/dom.ts:285 (observePointer)
- scenario: With a mouse parked over a pointer-aware container, tap the same container on a touchscreen laptop. The touch overwrites the mouse's coordinates. The touch's pointerleave after release clears the strategy input and stops tracking even though the mouse is still inside. The layout stays in its no-pointer state until the mouse moves again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: active pointer coordinates and teardown are shared across pointer IDs
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 6 findings, files read: 5 -->
