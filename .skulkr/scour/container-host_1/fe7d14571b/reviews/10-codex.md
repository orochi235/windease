## Fast drop previews give the strategy pre-drop collapse answers
- where: src/container-host/compute.ts:150 (compute)
- scenario: A grid-backed strategy lays out a nested pane using its collapse extent. The store policy opens the pane when its parent has more than one child. Drag a second child in from another root. The fast hook receives the ordinary collapsed pane, while returning null from that hook makes the ordinary preview path give the strategy the open pane it will actually lay out after the drop.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: fast hook uses items from the committed parent instead of the projected parent
- confidence: sure

## Updating a returned view bypasses layout notifications
- where: src/container-host/host.ts:183 (ContainerHost.view)
- scenario: A headless binding calls setView with a nonidentity view, reads layout, then obtains view(), updates x and passes that object to setView. The previously returned layout snapshot changes in place. The setter sees the same x already in host state and skips publishing, so a subscriber can keep drawing at the old pan.
- evidence: read
- severity: medium
- fix: src/container-host/types.ts, src/view.ts
- size: design
- cause: view getter and layout snapshot expose the mutable host value
- confidence: sure

## An observed pointer can stay active in a rotated box’s empty corner
- where: src/container-host/dom.ts:258 (observePointer)
- scenario: While the pointer is over a wheel- or animation-rotated container, move the container so the stationary pointer lies within its screen bounding rectangle but outside its actual rotated box. The frame callback still reports a layout-space pointer outside the box instead of clearing it. This occurs while a nested drag handle holds pointer capture and keeps boundary events from clearing the pointer, so a pointer-driven Warp pass can keep deforming the container outside hover.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: axis-aligned containment is used before inverse-transforming the pointer
- confidence: sure

## A move from one pointer can be cleared by another pointer leaving
- where: src/container-host/dom.ts:312 (observePointer)
- scenario: On a multitouch screen hold one finger over the observed container, touch with a second finger, then move the first finger and lift the second. The second finger’s pointerleave clears the position just supplied by the first and stops tracking even though the first remains in the container. A pointer-driven strategy reverts until the first finger moves again.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pointer positions and boundary events have no pointer identity
- confidence: sure

## Content-width measurement still lets a flex row stretch the measured box
- where: src/container-host/dom.ts:32 (maxContentWidth)
- scenario: Use the documented observeNatural max-content option on an inner element with short text and flex: 1 in a wide horizontal flex wrapper. The temporary width and flex-shrink overrides leave flex-grow and flex-basis in effect, so the computed width includes the flex row’s available space. The host reports the allocated width instead of the unwrapped text width.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: width probe leaves flex allocation active
- confidence: sure

## A natural-size observer batch can report an old measurement to a new binding
- where: src/container-host/dom.ts:139 (observeNatural)
- scenario: Two measured panes resize together. As the first result synchronously notifies a host subscriber, the subscriber reuses the second pane’s element for a different child and binds it again. The remaining entry was collected for the old child but is looked up against the new registration, which receives the previous child’s height before its own measurement arrives.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: observer entries are matched to owners after earlier entries can replace those owners
- confidence: sure

## Content width stays stale when inherited text styles change without a resize
- where: src/container-host/dom.ts:207 (observeNatural)
- scenario: Measure a single-line label inside a fixed-width box with a fixed line-height. Toggle an ancestor’s compact-mode class to change the inherited font-size using an already loaded font. The element and chrome retain the same box sizes, and the ancestor is outside the mutation observer’s subtree and above the observed chrome. The host keeps the previous unwrapped width until some unrelated change triggers a new measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unwrapped width can change independently of the observation sources
- confidence: sure

## Host layout drops the strategy’s rectangle channel definitions
- where: src/container-host/compute.ts:195 (compute)
- scenario: A headless host renders a stack, which publishes its band and tab rectangles through channels plus channelRects. The host receives the component numbers but loses the strategy’s rectangle definitions, so a generic binding cannot identify and map those coordinates as rectangles. Both the normal return and the fast preview return discard the definitions.
- evidence: read
- severity: low
- fix: src/container-host/types.ts
- size: line
- cause: partial projection of strategy results
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 8 findings, files read: 5 -->
