## A full-width grid child can make drop seams run down the columns
- where: src/react/dnd/useDropIntentTarget.ts:134 (flowAxis)
- scenario: A CSS flow grid has two columns, a heading spanning both, then cards A and B side by side. The heading and A are the first two rectangles, so their horizontal overlap and vertical separation select the y axis. A pointer moving from the left half to the right half of A cannot cross its insertion midpoint as it would in the grid's actual row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis inference from first two children overrides grid auto-flow
- confidence: sure

## Wrapped flex lines can be merged when their items are offset along the main axis
- where: src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)
- scenario: In a 100px wrapped row, give two 40px cards opposite 60px main-axis margins, with the first card on the left of line one and the second on the right of line two. Their box coordinates satisfy followsMainAxis despite their separate lines. A drop in the empty space left of the second card then compares against the first line's midpoint and can insert before the first card instead of before the second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: main-axis separation overrides cross-axis line membership
- confidence: sure

## Split handoff tests the displaced stack pane while the resolver tests its base layout
- where: src/react/dnd/useDropIntentTarget.ts:319 (useDropIntentTarget)
- scenario: Hover a stack's tab band to trigger a preview that grows the band, for example by adding a bar under tabs: 'stacked'. Then move into the portion of the original body taken up by the extra bar. The parent split resolver can still sample the stack's base slot, but the stack cession checks only the currently displaced body and keeps the drop. The same point can be handed to the parent before the stack preview opens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cession reads live preview geometry independently of hit-test baseline
- confidence: likely

## A frozen grid header can take a drop through the visible frozen corner
- where: src/react/dnd/useDropIntentTarget.ts:475 (useDropIntentTarget)
- scenario: Scroll a grid horizontally until a sticky column heading passes behind the doubly sticky corner. With the default seam axis and stackOnDrop enabled, hover the center of their overlap. Both qualify on y, and the loop picks the later heading even though the corner paints above it. The drop stacks onto the covered heading.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sticky hit selection ignores paint depth
- confidence: sure

## The documented custom drop resolver reverses insertion on a mirrored strip
- where: src/react/dnd/useDropIntentTarget.ts:490 (useDropIntentTarget)
- scenario: Use the README's custom resolveDropIntent example on a horizontal strip mirrored with scaleX(-1). Drag to the left of both children, after the last child in layout order. The callback receives screen x increasing to the right and rectangles in layout order, so its midpoint scan returns the seam before the first child. The built-in resolver returns the trailing seam for the same point.
- evidence: read
- severity: medium
- fix: README.md
- size: design
- cause: custom resolvers receive no main-axis direction
- confidence: sure

## A failed same-parent split layout shades the dragged pane's old slot
- where: src/react/dnd/useDropPreview.ts:119 (splitPreviewStyle)
- scenario: Register a custom parent strategy without registering the strip strategy used for splits. Drag A onto B's split edge in that parent with layout preview enabled. The host returns its base placements, which still include A. The overlay treats A's old placement as the prospective half and highlights it instead of the split edge on B.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: requested layout preview is treated as successful
- confidence: sure

## Changed drop policies leave the last hover accepted until another sample
- where: src/react/dnd/useDropTarget.ts:105 (useDropTarget)
- scenario: Keep the pointer stationary over an accepted target while a React state change replaces its acceptPolicy callback with one that refuses the drop. The memoized registration keeps its identity, so the update that would resample the point never runs. The preview and acceptance indicator remain visible, then release consults the new policy and rejects the drop.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: live callback replacement updates the answer without refreshing the hover
- confidence: sure

## A grip that becomes inline at a CSS breakpoint stops claiming touch
- where: src/react/dnd/useReorderSources.ts:86 (bindHandlePolicy)
- scenario: Style a span reorder handle inline-block on wide screens and inline on narrow screens. Mount wide and then rotate a phone to the narrow breakpoint. The display change updates no observed attribute, so the hook never adds the inline-grip marker. touch-action no longer applies to the inline span and a swipe scrolls instead of starting a drag.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: function
- cause: computed display is cached until a subtree mutation
- confidence: sure

## A row-spanning flow grid pane merges the insertion seams of two rows
- where: src/react/dnd/useDropIntentTarget.ts:219 (flowDropIntent)
- scenario: Arrange a two-column CSS flow grid with a pane spanning both rows in the first column, card A in the upper-right cell and B in the lower-right cell. Approach the left half of B with an incoming card. The spanning pane overlaps both rows, so they become one track and the midpoint scan stops at A, inserting before A instead of before B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-axis overlap joins separate grid rows through a spanning pane
- confidence: sure

## Files read
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 5 -->
