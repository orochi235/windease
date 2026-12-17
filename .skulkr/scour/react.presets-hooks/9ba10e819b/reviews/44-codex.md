## A CSS-hidden nested container still publishes navigable descendants
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: In a placed tree with a fixed-viewport nested Zone, set the nested Zone shell's display to none through its style prop while leaving the store nodes visible. Its parent still supplies a strategy slot, and the nested publisher projects its children from that slot even though the shell has no rendered box. Directional navigation can still see those children. The descendant rects and eligibility should be withdrawn while the shell is hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the display check only gates root-origin publication
- confidence: sure

## Hiding a root can strand its unplaced entries after unmount
- where: src/react/focus/usePublishGeometry.ts:299 (usePublishGeometry)
- scenario: Mount a visible, fixed-viewport stack root with an inactive tab. Its publisher writes that tab to the registry's unplaced map. Set the root's CSS display to none and refresh geometry, then unmount the view while leaving the store and GeometryProvider mounted. When display becomes none the publisher loses its root rect, skips updating the unplaced map, and clears its own cleanup reference. Unmount can no longer remove the stale list, so geometry still reports the tab as explicitly withheld by a view that is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loss of root ownership forgets eligibility bookkeeping without withdrawing the owned entry
- confidence: sure

## A withheld height-sized pane keeps wrapping at the old width after strip padding changes
- where: src/react/measure.tsx:84 (unplacedMeasureWidth)
- scenario: Use a vertical strip with overflowMode 'unplaced', a 200px viewport, and 50px horizontal padding on each side. Let a height-measured text pane place at 100px wide, then reduce the viewport height enough to withhold it. Remove the horizontal padding without changing the viewport width. The probe stays at 100px even though the strip would now place it at 200px. Choose a height budget between the text's wrapped heights at those widths and the old measurement prevents the pane from coming back.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx, src/layout/strip/placed.ts
- size: design
- cause: the probe infers cross-axis space from viewport width alone
- confidence: sure

## Unmounting the last geometry publisher leaves its animation frame pending
- where: src/react/focus/usePublishGeometry.ts:61 (refreshOnFrame)
- scenario: Scroll a container and unmount the last publisher for that registry and window before the next paint. The teardown removes the measurement and listeners, but the scheduled callback still holds the registry and runs after unmount. The existing "drops a pending frame when the root unmounts" test checks that the callback itself is canceled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared frame state records a pending window without retaining a cancellable handle
- confidence: sure

## Measuring only width can collapse a nested flow grid's fractional rows
- where: src/react/measure.tsx:69 (MeasuredContent)
- scenario: Place a nested flow Zone inside a horizontal strip and give it sizing { w: 'content' }. Its shell has a definite 300px height and gridTemplateRows '1fr 1fr', with one short panel in each row. The measurement box becomes the grid that actually contains the panels and .windease-measure gives it height: max-content. Its fractional rows size to short content instead of dividing the 300px shell. Measuring the requested width axis should preserve the vertical grid layout.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: function
- cause: the measuring wrapper always applies intrinsic height even for width-only measurement
- confidence: likely

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
