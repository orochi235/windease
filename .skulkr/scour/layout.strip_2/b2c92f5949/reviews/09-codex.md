## A strip reports zero-width panes as shown to focus successor selection
- where: src/layout/strip/strategy.ts:59 (shownChildren)
- scenario: In a strip ordered A, B, C, resize B to 0px and close focused A. The successor picks invisible B ahead of visible C because B has no policy collapse extent. Directional navigation excludes B's zero-width rect.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: focus eligibility checks collapse hints without checking rendered extent
- confidence: sure

## Coincident resize seams make one divider unreachable by pointer
- where: src/layout/strip/layout.ts:140 (layoutStrip)
- scenario: In a 174px horizontal overlap strip with fixed widths 120, 90 and 120, `overlapSpacing` starts the second pane at x=30. The first and second resize handles both cover x=118 through 122 for the entire cross axis, at the same depth. The React adapter gives them identical hit areas, so only the top one receives pointer input. A three-pane neighbor strip also reaches this state when its middle pane is dragged to 0px with zero gap.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: independently emitted trailing-edge hit targets can coincide
- confidence: sure

## Reveal packing reverses the order of hidden panes around a narrow trailing pane
- where: src/layout/strip/handles.ts:120 (revealHandles)
- scenario: In a full 104px neighbor strip, let visible A and B be 100px and 4px, with one hidden pane before B and another after B. The middle reveal's preferred x is 102 and the trailing reveal's is 100. Sorting by these provisional positions places the trailing reveal first, then packing puts both before the resize seam, with the trailing item's handle to the left of the middle item's. Since these controls stand in for the hidden slots, their spatial order should match child order.
- evidence: read
- severity: low
- fix: src/layout/strip/handles.ts
- size: function
- cause: reveal order follows conflicting preferred coordinates instead of child order
- confidence: sure

## Extent-based overflow withholds a pinned pane before an unpinned sibling
- where: src/layout/strip/placed.ts:49 (placedOf)
- scenario: In a 240px strip with `overflowMode: 'unplaced'`, put an unpinned 180px pane before a pinned 120px pane. Both survive the count pass. The extent pass admits the unpinned pane and withholds the pinned one, even though the pinned pane fits on its own. The pinning design specifies that unpinned children go to `unplaced` before pinned children.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: function
- cause: pin priority is applied to count capacity only
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 4 findings, files read: 8 -->
