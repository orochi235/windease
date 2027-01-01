## Scroll clip stays stale when padding replaces border
- where: src/container-host/dom.ts:395 (observeScroll)
- scenario: Bind an overflow scroller with a fixed border-box width, then switch its class from a 10px border to 10px padding on each side. The content-box and border-box widths both stay the same, but clientWidth grows by 20px. Neither resize observation fires for that change, so the host keeps the old visible width and trailing sticky placements stay 20px inward until another scroll or resize.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: scroll clip depends on padding-box dimensions that neither observed box fully describes
- confidence: sure

## Measuring a second view can leave its ancestor using the first view’s size limits
- where: src/container-host/inputs.ts:72 (setViewport)
- scenario: Attach two hosts for the same nested strip. Give the second host a child filter that excludes the pane with the largest minimum size. Measure the first host and cache the outer host's layout while the second is still unmeasured. When the second host first gets a viewport, it becomes the default measured host used by nested limit calculation, but a normal squeeze strip fails limitsReadViewport and the outer host never rechecks its cached limits. It allocates space for the excluded pane until another invalidation.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: the viewport notification checks width-dependent limits but omits changes in which host supplies the limits
- confidence: sure

## A split preview lets inner sticky panes stick to the outer scroller
- where: src/container-host/outcome-preview.ts:481 (previewLayout)
- scenario: Preview a split in an outer strip with its default squeeze mode, displayed in a scroll frame narrower than its designed viewport. Set overflowMode to scroll in the new inner strip's config and give the incumbent placement.sticky. The incumbent keeps its sticky flag when moved into the trial strip. Its local sticky inset is copied to the outer layout, so shownRect pins it to the outer clip as it scrolls past the split. After commit, the incumbent is sticky within the inner strip's own view and moves with that strip when the outer frame scrolls.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: a new wrapper’s local sticky inset is published as an outer viewport inset
- confidence: sure

## A stack-wrap preview loses the inactive tab from its unplaced list
- where: src/container-host/outcome-preview.ts:533 (previewLayout)
- scenario: Drop a pane onto another pane to create a stack in a row. The trial stack places its active tab and reports the other tab in unplaced. The preview projects the active placement and both tab channels, but its final unplaced list comes only from the outer row, where the wrapper was placed. A host using unplaced to account for withheld bodies gets neither a placement nor an unplaced entry for the inactive tab.
- evidence: read
- severity: low
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: only the outer unplaced list is projected
- confidence: sure

## A preview shows a reveal handle whose drag direction the live host refuses
- where: src/container-host/outcome-preview.ts:705 (sameHandleTargets)
- scenario: In a 200px scrolling strip with resizeMode set to neighbor and overshoot set to hide, place two fixed 60px panes followed by a hidden pane. Its reveal handle points forward while there is room after the shown panes. Preview inserting a fixed 100px pane immediately before the hidden pane. The strip now puts the same reveal handle before the trailing edge and reverses its direction. The preview renders it because the ID and pane still match, but the live reveal check requires the held and live directions to match, so the visible handle cannot reveal the pane.
- evidence: read
- severity: low
- fix: src/container-host/outcome-preview.ts
- size: line
- cause: handle matching omits reveal direction
- confidence: sure

## A rolled-back replacement leaves its measurement on the original pane
- where: src/container-host/host.ts:125 (setNaturalSize)
- scenario: Measure a visible content-sized pane, then use store.transact to unregister it, register a replacement under the same ID and report the replacement's larger natural size. If the transaction throws, the store restores the original pane and delivers no removal event. The host's size map has already overwritten the original report. Both naturalSize and the next layout use the abandoned replacement's measurement for the restored pane.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/container-host/state.ts
- size: design
- cause: the measurement owner is captured but the ID-keyed write survives rollback and readers ignore owner identity
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 7 -->
