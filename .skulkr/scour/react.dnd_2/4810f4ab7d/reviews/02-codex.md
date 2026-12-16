## A grid item spanning rows can merge those rows into one drop track
- where: src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)
- scenario: In a two-column CSS grid with equal square cells, A spans the first column across two rows, B occupies the top right, and C occupies the bottom right. The first pair infers the x axis, but A overlaps both rows and merges all three children into one track. A pointer in the left half of C then hits B's midpoint first and inserts before B, even though the pointer is in C's row and should insert before C.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: transitive cross-axis overlap merges distinct grid rows
- confidence: sure

## The displaced hit test rounds fractional container borders
- where: src/react/dnd/useDropIntentTarget.ts:96 (unshiftedChildren)
- scenario: Give a placed container a fractional-width border, such as 1.5 CSS pixels at a device scale that preserves it. Before the preview, the measured child seam includes the fractional inset. Once the preview is open, the hit test reconstructs the same seam using the integer client inset and can resolve the other side of the seam while the pointer stays still, including on release.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: rounded client inset in baseline projection
- confidence: sure

## A right-aligned item on a new flex line can be treated as part of the previous line
- where: src/react/dnd/useDropIntentTarget.ts:214 (flowDropIntent)
- scenario: In a 300px-wide wrapping flex row with a 40px column gap, use fixed-width items A, B, and C of 60px, 70px, and 100px. Give C an auto left margin. A and B end at x=170, and C wraps and starts at x=200 on the next line. The hit test sees C progressing along x and merges the two lines even though their cross-axis bounds are disjoint. Dropping in the empty left side of the second line inserts before A instead of before C.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: main-axis progression is treated as proof of a shared flex line
- confidence: sure

## Edge scrolling displaces frozen drop targets in the hit test before the scroll event
- where: src/react/dnd/useDropIntentTarget.ts:95 (unshiftedChildren)
- scenario: With a live insertion preview open in a scrolling strip, a sticky pane is already held at its inset. The edge-scroll step moves the scroller synchronously and the engine immediately samples the seam. The layout's saved scroll offset is still from before that step, so the sticky pane is projected as moving with the content. A pointer just inside its trailing edge can resolve against the pane underneath until the scroll observer catches up.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: baseline projection combines a live scroll transform with an older sticky offset
- confidence: sure

## Converted inline handles can stay inline-block after their CSS layout changes
- where: src/react/dnd/useReorderSources.ts:102 (bindHandlePolicy)
- scenario: Use the documented span grip in handle mode. A responsive stylesheet makes it inline on narrow screens and flex on wide screens. At the narrow width it receives the inline-grip marker and its important inline-block rule. Resizing the viewport to the wide breakpoint produces no observed DOM mutation, so the marker keeps overriding display and the grip never becomes a flex box.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts, src/react/styles.css
- size: design
- cause: cached inline classification has no CSS breakpoint invalidation
- confidence: sure

## The stack model can report a collapsed tab as active outside layout scope
- where: src/react/dnd/useStack.ts:76 (useStack)
- scenario: Render a tab strip beside its stack with the documented useStack hook. Tab B is active, and zoom names tab A, an empty container which the store's collapse policy collapses. The stack strategy ignores zoom for collapsed A and shows B. Without scoped placements, the hook selects A merely because it is lifecycle-visible, so the tab strip marks the wrong tab active.
- evidence: read
- severity: low
- fix: src/react/dnd/useStack.ts
- size: function
- cause: the unscoped zoom fallback omits the strategy's collapse check
- confidence: sure

## A failed same-parent split preview shades the dragged pane's original slot
- where: src/react/dnd/useDropPreview.ts:119 (splitPreviewStyle)
- scenario: Drag A onto the split band of sibling B in a container that admits the structural drop. Set the new strip's splitConfig to use overflowMode 'unplaced' and pane sizes that do not both fit B's slot. The layout adapter falls back to the ordinary layout, where A still has its original placement. The shade uses A's entire old slot as if it were the new split half, instead of falling back to B's slot or suppressing the preview.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts, src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: preview mode is mistaken for a successfully produced preview layout
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
