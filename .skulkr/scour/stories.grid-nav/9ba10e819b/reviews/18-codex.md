## The periodic table shows a refusal for coordinates the user has already changed
- where: src/react/stories/Grid.stories.tsx:437 (PeriodicTable)
- scenario: Drag Oxygen into flow at column 1, row 0, then try to place Hydrogen there. The story correctly refuses. Edit the column to 2, an empty cell. The live status still says that cell contains a flowing element, and the store subscription continues to check column 1 until another submission or store change clears it. The status should clear when its request changes or identify the coordinates of the failed submission.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: refusal status outlives its form values
- confidence: sure

## The navigation policy stops wrapping when the first pane is hidden by CSS
- where: src/react/stories/NavigationPolicy.stories.tsx:63 (wrapAround)
- scenario: Apply the responsive visibility rule used by the navigation browser test to Alpha in the custom board. Press Right on Delta while Alpha is hidden. The policy still picks Alpha from the store's visible children, the resolver rejects its missing navigation rectangle, and built-in Right finds nobody past Delta. The custom row should wrap to Bravo, the first displayed pane.
- evidence: read
- severity: low
- fix: src/react/stories/NavigationPolicy.stories.tsx
- size: function
- cause: policy ignores navigation geometry
- confidence: sure

## A page-named click affordance without metadata crashes PageDots
- where: src/react/stories/PageDots.tsx:13 (PageDots)
- scenario: Use the overlay with a custom pager emitting a click affordance with id `page:2` and label `Page 2`, using the exact metadata-free affordance supplied by the childless page-click test in src/react/presets-affordances.test.tsx. The id passes the prefix filter, then reading `meta.current` throws during render. The overlay should handle or skip an affordance that lacks usable page metadata.
- evidence: read
- severity: low
- fix: src/react/stories/PageDots.tsx
- size: function
- cause: id prefix treated as validation of metadata
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx

<!-- done: 3 findings, files read: 9 -->
