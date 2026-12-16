## A structural preview keeps stale geometry for the promoted pane
- where: src/container-host/wire.ts:128 (wire)
- scenario: Preview dragging one pane out of a two-child auto-unsplitting strip group into its parent, as in the settled-departure test. The preview lays out the survivor in the group's slot. While the pointer is stationary, change the survivor's preferred width from 160 to 200 through setHints. The survivor is neither a direct child nor the source, so the parent keeps the cached 160-pixel preview until another input invalidates it.
- evidence: read
- severity: medium
- size: function
- cause: promoted descendant tracked for measurement notifications only
- confidence: sure

## Warp can veto a seam drag that preserves a locked sibling's size
- where: src/container-host/placement.ts:140 (applyPlacements)
- scenario: Wrap the vertical neighbor-resizing strip in warp with tilt: 1. Use a 400-pixel viewport and three panes with preferred heights of 100 pixels, with the third resize-locked, as in the placement-control test. Drag the seam between the first two. Strip proposes pinning the third pane at its already-rendered base height. Tilt changes that pane's projected height, so the host sees a difference and rejects every proposal. The seam should move while holding the third pane in the strip's own geometry.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/layout/warp.ts
- size: design
- cause: base-strategy size compared with warped rectangle
- confidence: sure

## Raising a shaded desktop window swaps cascade positions
- where: src/container-host/strategy-calls.ts:63 (holdRaisedPlacement)
- scenario: Use desktopStrategy() without an inner strategy, set minimize: 'icon', and minimize two implicitly positioned windows. Both still appear as shaded windows and occupy successive cascade slots because there is no inner icon layer. Raise the first. Both windows exchange their positions because the float hook classifies them as icons and the host holds neither. Raise should change their paint order alone.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: line
- cause: implicit-position check treats shaded windows as icons without an icon layer
- confidence: sure

## Changing a child's pinning policy can leave a filtered layout stale
- where: src/container-host/wire.ts:109 (wire)
- scenario: A host uses includeChild to show only subcontainers that allow pinning. Disable pinning on a direct child whose own children hold no pins. In an unthrottled store, setAllowsPinning changes that child's record and emits container.allowsPinningChanged, which wire ignores. The parent container record stays the same, so the catch-all subscription also leaves the cached layout untouched and the filtered-out child retains its slot.
- evidence: read
- severity: low
- size: line
- cause: missing container policy event subscription
- confidence: sure

## A keyboard page command uses stale collapse geometry under throttling
- where: src/container-host/strategy-calls.ts:319 (command)
- scenario: Use a flowed pageStrategy over a strip with overflowMode: 'unplaced', a 200-pixel body, and two panes that each need 160 pixels when open. The first pane is an empty group held at zero by collapse(). Show its child with publication throttled, then send the pager's next command. The truth-based command collects the current panes but projects collapse through the published records, so it still treats the group as empty. It sees only one page and leaves the page state at zero even though the live command inputs require two pages.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: live child projection consults published collapse records
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 5 findings, files read: 5 -->
