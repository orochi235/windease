## Desktop presets clip scrollable overflow when they omit the default mode
- where: src/react/stories/ExoticDesktop.stories.tsx:387 (PresetView)
- scenario: Open Mac OS 9 WindowShade and drag Calculator across the left edge until the whole window is outside the viewport. The preset has no clamp or explicit overflow mode. Desktop layout reports the negative overflow under its default scroll mode, but the story puts the preset in a clipped, fitted frame and supplies no scroll ref to recover the window.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: omitted overflow mode treated as fitted even for a desktop strategy
- confidence: sure

## The grid story directs users to drag the body of handle-only tiles
- where: src/react/stories/ExoticGrid.stories.tsx:257 (Presets)
- scenario: In the Grafana preset, start dragging CPU Busy from its body below the title. The story's usage comment says to drag a tile by its body, but the preset uses reorder: 'handle' and Tile marks only the title as a handle.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx
- size: line
- cause: blanket instructions for two reorder modes
- confidence: sure

## The Windows 8 grid can insert before a tile when dropped beyond the last column
- where: src/react/stories/ExoticGrid.stories.tsx:57 (columnDropIntent)
- scenario: Scroll the Windows 8 Start screen all the way right and drop a tile in the right padding, to the right of every remaining tile and above the midpoint of the tile the resolver picks. The horizontal distance selects the rightmost tile edge and the vertical midpoint turns the result into an insertion before that tile. In this left-to-right column flow, the trailing padding should offer the end of the order regardless of vertical position.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx
- size: function
- cause: trailing padding uses an in-column midpoint rule
- confidence: sure

## Pack statistics stay on the old layout during a reorder preview
- where: src/react/stories/ExoticPack.stories.tsx:90 (Scenarios)
- scenario: In Google Keep, drag the tall packing checklist to a different position and hold over an accepted insertion that changes the masonry extent. Container renders the proposed order, but the fill percentage still comes from running the packer against the committed order. It updates only on drop even though the displayed geometry has already changed.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticPack.stories.tsx
- size: function
- cause: statistics and canvas use different layout inputs
- confidence: likely

## Splitting pane 2 publishes the split before configuring it
- where: src/react/stories/Floating.stories.tsx:156 (toggleSplit)
- scenario: Click “Split pane 2, or undo it” in Snap Fill. The split commits and emits its events while panel-2b still lacks its display title and the group still lacks auto-unsplit. The click then commits those updates separately. The complete split, including the setting its undo depends on, should become visible in one commit.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx
- size: function
- cause: one story action spans three store transactions
- confidence: sure

## Restoring and splitting the legend clips its button
- where: src/react/stories/Floating.stories.tsx:229 (FloatingZone)
- scenario: Open Restore Then Split and click the restore button. The vertical split gives the legend roughly half its former 110px height. Its chrome still draws the two text rows above the button and uses the non-scrolling legend body, so the bottom of the button is clipped. The button should remain fully visible or reachable by scrolling in the split pane.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx, src/react/stories/floating.css
- size: function
- cause: full-height legend chrome reused in a half-height split
- confidence: likely

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 6 findings, files read: 7 -->
