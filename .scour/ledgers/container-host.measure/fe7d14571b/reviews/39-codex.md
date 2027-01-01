## Scroll clipping can stay stale when padding replaces border
- where: src/container-host/dom.ts:395 (observeScroll)
- scenario: A 300px border-box scroller switches from a 4px border and 8px padding on each side to a 2px border and 10px padding. With overlay scrollbars, the content width and border-box width stay the same while clientWidth grows by 4px. At rest neither ResizeObserver nor a scroll event samples the new clip, so layout().visible retains the old width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: client extent sampled through observers of different boxes
- confidence: sure

## A flattened stack omits its inactive tab from the unplaced list
- where: src/container-host/outcome-preview.ts:518 (previewLayout)
- scenario: Stack an incoming pane onto a pane in a strip using the default stack strategy. The preview flattens the new stack's active body and exposes both tabs' channels, but layout().unplaced omits the inactive pane. A host using unplaced to account for withheld panes has no entry for that tab, even though the same stack reports it as unplaced after commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unplaced projection reads only the outer layout
- confidence: sure

## Flattened split children can paint in reverse order at equal depth
- where: src/container-host/outcome-preview.ts:486 (previewLayout)
- scenario: Preview a start-edge split from another container into a single occupied slot with a layout preview and split config `overflowMode: 'overlap'`. Give both children preferred widths large enough to overlap inside the slot. The trial orders the source first and the incumbent second at z = 0, so after commit the incumbent is in front. In the preview React appends the source's placeholder and shaded rectangle after the incumbent. The flattened rectangles share a depth because there is no inner depth spread or other outer slot, so the shade incorrectly covers the incumbent where they overlap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: equal inner depths assume the trial and mounted paint orders match
- confidence: sure

## A failed node replacement can leave the original pane using the replacement's measurement
- where: src/container-host/host.ts:125 (setNaturalSize)
- scenario: Follow the replacement-in-a-transaction pattern in src/container-host.placement-control.test.ts. Start with a content-sized pane measured at 80px. Inside store.transact unregister it, register another pane with the same ID, report 160px, then throw. The store restores the original pane. Its host retains 160px for that ID and uses it on the next layout instead of the original 80px.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: measurement ownership is recorded without rolling back replacement measurements
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 4 findings, files read: 7 -->

