## Fast grid previews retain a group that the drop removes
- where: src/container-host/compute.ts:95 (compute)
- scenario: A grid contains an auto-pruning group with one child. Drag that child out of the group and into the grid. The fast preview still counts and lays out the group alongside the arriving child, while the move prunes the group. At a grid capacity limit this can turn a fitting projection into a rejected preview. The ordinary preview path projects the departure before laying out the destination.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: fast hook bypasses structural departure projection
- confidence: sure

## A scrolled ancestor leaves the strategy pointer in the old layout position
- where: src/container-host/dom.ts:160 (observePointer)
- scenario: Bind pointer input to a layout element inside a separate scrolling wrapper, as in the host's scroll binding contract. Move the mouse over the layout and scroll the wrapper with the mouse stationary. The layout element moves relative to the pointer, but its own scroll listener does not hear the wrapper's scroll event. A pointer-driven effect keeps receiving the old content point until the mouse moves again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listens only to scroll on the measured element
- confidence: sure

## A seam gesture can leave its first pane resized when a placement listener removes the second
- where: src/container-host/placement.ts:139 (applyPlacements)
- scenario: Drag a strip seam in neighbor mode between two uncontrolled panes. An app's synchronous node.placementChanged listener removes the second pane in response to the first pane's size change, for example when closing an adjacent tool. The second patch still targets the removed ID and throws after the first size has already changed. If the listener moves the second pane instead, the old host applies its resize to a child now owned by another container.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: synchronous events expose a partially applied placement batch
- confidence: sure

## A throttled flow-mode change can remain invisible after publication
- where: src/container-host/wire.ts:57 (wire)
- scenario: With lifecycle dwell enabled, hide a visible container and change its hints.render to flow while its node record is held. A layout read after the hints event still sees the published placed hint and clears the dirty bit. When the parent record publishes, the container capability reference is unchanged and the event only flags children, so layout keeps returning placed until another invalidation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: publication backstop omits inputs on the host's own node
- confidence: sure

## A cell hit test can consult a page that has yet to appear
- where: src/container-host/strategy-calls.ts:36 (cellAt)
- scenario: Use an assigned page strategy over a grid in a throttled store. Switch from page 0 to page 1 and hit-test before the state publishes. Layout still shows page 0, but cellAt uses the truth page state and measures occupancy with page 1's children. It can offer a cell visibly occupied on page 0, or reject a visibly empty one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: published layout inputs mixed with truth strategy state
- confidence: sure

## Changing chrome padding through an ancestor class can leave a pane measured at its old size
- where: src/container-host/dom.ts:109 (observeNatural)
- scenario: A content-sized pane has content-box chrome with a fixed content width and padding from a theme class on an ancestor. Toggle that class to increase padding while the content dimensions stay constant. The default chrome ResizeObserver observes the content box, and the mutation observer only watches the chrome element's own attributes. Neither reports the change, so the last natural width excludes the added padding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: chrome observation uses the box that excludes chrome decoration
- confidence: sure

## Reusing a scroll point mutates the published layout without notifying subscribers
- where: src/container-host/inputs.ts:43 (setScroll)
- scenario: A headless canvas host keeps a mutable camera offset, passes it to setScroll, then changes x in place and calls setScroll again on the next frame. The cached layout already aliases the updated object and the next call compares that object to itself. The public snapshot changes under the same identity and subscribers never learn about the second offset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cached snapshot aliases the caller's scroll input
- confidence: sure

## Files read
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts
<!-- done: 7 findings, files read: 10 -->
