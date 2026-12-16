## Raising a desktop window can move a controlled sibling that declines its placement proposal
- where: src/container-host/strategy-calls.ts:115 (holdRaisedPlacement)
- scenario: In a desktop with two implicitly cascaded windows A and B, control B's placement and leave it implicit when the host requests a change. Raising A puts B first and the hold simulation assumes both windows become explicit. The host writes A's old origin to the store but only proposes B's old offset, so B cascades at the origin and overlaps A. This raise is meant to change paint order while preserving the positions.
- evidence: read
- severity: medium
- size: design
- cause: simulating controlled holds as committed writes
- confidence: sure

## A proposal combining pane sizes and strategy state can leave half the gesture applied
- where: src/container-host/placement.ts:172 (applyPlacements)
- scenario: A typed custom strategy proposes new sizes for two panes and returns new state from reduce. A synchronous placement event listener switches the container's strategy on the first size write. The next iteration sees that the strategy is stale and returns, leaving the first size in placement while the other size and state are discarded. Subscribers can trigger the same split by destroying the host on the first write. The proposed edits need a single commit boundary before observers can interrupt the batch.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/store/patches.ts
- size: design
- cause: piecemeal publication inside a non-rollback transaction
- confidence: sure

## A drop preview keeps stale geometry when the pane it would promote changes size
- where: src/container-host/wire.ts:137 (wire)
- scenario: Preview dragging one of two panes from an auto-unsplitting strip group into its parent. The preview uses the surviving pane's width for the group's on-screen slot. If an app calls setHints on the survivor while the pointer is still, the preview keeps the old width. The survivor is neither a direct child of the target nor the source, and updating its hints replaces no source ancestor record. The preview should recompute when the survivor's layout inputs change.
- evidence: read
- severity: medium
- size: function
- cause: missing invalidation for the promoted pane's store record
- confidence: sure

## The scroll field's instructions put sticky panes at the wrong position under zoom
- where: src/container-host/types.ts:38 (ContainerLayout.sticky)
- scenario: A headless binding uses the documented stuckRect(placement, inset, scroll) call with the layout's scroll field. At scale 2, a reported 100-pixel scroll is 50 layout pixels. The documented call moves a sticky pane by 100 layout pixels, while converting with toLayoutScroll gives the 50 layout pixels needed to hold it in place.
- evidence: read
- severity: low
- size: line
- cause: scroll units omitted from the API documentation
- confidence: sure

## A tilted strip rejects a resize that preserves the locked pane's extent
- where: src/container-host/placement.ts:140 (applyPlacements)
- scenario: In a 400-pixel-tall vertical strip with neighbor resizing, three panes prefer 100 pixels each and the third is resize-locked. Dragging the first seam by 10 pixels proposes 110, 90 and a 100-pixel hold for the third pane. With warp and positive tilt, the third pane's drawn height is less than 100 because its bottom edge is above the near edge. The host compares the 100-pixel placement patch in the strip's coordinates with that smaller drawn height and rejects the entire drag, even though the proposed hold preserves the pane's extent.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/container-host/strategy-calls.ts, src/layout/warp.ts
- size: design
- cause: comparing placement units with projected geometry
- confidence: sure

## Resizing two uncontrolled panes can resize a third pane that is both controlled and locked
- where: src/container-host/placement.ts:149 (applyPlacements)
- scenario: In a 400-pixel-tall filled strip using neighbor resize, three panes start at their preferred 100 pixels. The third pane has lock.resize and a placement owner that defers applying requests. A drag of the first seam writes 110 and 90 pixels to the first two panes and only requests the 100-pixel hold for the third. Before the owner applies that hold, the third pane takes the leftover space. The lock should preserve its 100-pixel extent throughout the gesture.
- evidence: read
- severity: medium
- size: design
- cause: committing dependent sizes before a controlled hold lands
- confidence: sure

## Commands and arrival hooks mix live children with stale collapse decisions
- where: src/container-host/state.ts:124 (visibleItems)
- scenario: In a throttled store with a collapse policy, show the first child of a previously empty tool tray and immediately issue a layout command that uses each tray's collapse extent to choose its destination. The command takes the outer container's live children, but the adapter checks the tray's published descendants and still supplies its collapsed extent. An affordance dispatched against the same live tree sees the tray open. Arrival hooks get the same mixed projection while placement is being committed.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/container-host/strategy-calls.ts
- size: function
- cause: published collapse resolver used for truth projections
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 7 findings, files read: 5 -->
