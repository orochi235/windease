## A wrapped flex line can merge with the next line when the next item begins farther along the main axis
- where: src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)
- scenario: A 300px-wide wrapping flex row has a 120px first card, a 160px second card with `margin-inline-start: auto`, and a 24px column gap. The second card wraps and starts at x=140, past the first card's right edge at x=120. The resolver merges their disjoint rows, so a drop at x=260 on the first row inserts after both cards instead of between the rows.
- evidence: read
- severity: medium
- size: function
- cause: main-axis progression overrides disjoint flex line geometry
- confidence: sure

## An element split shade paints over a sibling that obscures the split target at the same depth
- where: src/react/dnd/useDropPreview.ts:141 (splitPreviewStyle)
- scenario: A placed layout renders two partially overlapping panes at equal z, with the later pane on top. Hover the exposed edge of the earlier pane with `splitPreview="element"` so the shaded half extends into the overlap. The shade is inserted after both panes with their shared z-index, so it paints over the later pane where only the split target should be shaded.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: function
- cause: the shade shares the target's depth but loses its sibling paint order
- confidence: sure

## A full-width first card makes a multi-column flow grid resolve every drop vertically
- where: src/react/dnd/useDropIntentTarget.ts:134 (flowAxis)
- scenario: A row-major CSS grid has two equal columns, a first card spanning both columns, and two ordinary cards side by side in the second row. Comparing only the first two cards infers y. Moving the cursor horizontally across the second row at a fixed y then keeps resolving the same seam, so the user cannot insert between the two cards by aiming between their horizontal midpoints.
- evidence: read
- severity: medium
- size: function
- cause: two-rectangle axis inference bypasses the grid's placement direction
- confidence: sure

## A detached drop target keeps overriding the live target's policy and resolver
- where: src/react/dnd/useDropTarget.ts:39 (useDropRegistration)
- scenario: A container has its regular target and a later `useDropTarget` on a conditional DOM element with `acceptPolicy: () => false`. Hide only the conditional element while keeping its owning component mounted. The hook keeps the upper registration active, and the engine falls back to the regular target's bounds while retaining the detached layer's rejection policy. Drops on the regular target remain rejected until the upper hook unmounts or is explicitly disabled.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: layer presence gates geometry but leaves policy and resolver overrides active
- confidence: sure

## A responsive handle keeps the inline display override after its stylesheet changes the display
- where: src/react/dnd/useReorderSources.ts:87 (bindHandlePolicy)
- scenario: A handle-mode source contains a span grip that is inline on mobile and uses `display: inline-flex` at a wider media query. Mount on mobile and widen the window. The observer receives no DOM mutation, leaving `data-windease-inline-grip` in place. Its important inline-block rule overrides the new inline-flex layout. In the reverse direction a grip can become ordinary inline without getting the box needed for touch-action.
- evidence: read
- severity: low
- size: function
- cause: computed display is refreshed only after mutations inside the source
- confidence: sure

## A single CSS grid row can be split into two drop tracks by item alignment
- where: src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)
- scenario: A flow target declares axis x and uses a 120px CSS grid row with two 30px-high cards. The first aligns to the top of its cell and the second to the bottom. Their cross-axis boxes do not overlap, so the resolver invents two tracks. A drop to the right of both card midpoints at the first card's height inserts between the cards, though both belong to the same grid row.
- evidence: read
- severity: low
- size: function
- cause: cross-axis box overlap substitutes for grid track membership
- confidence: sure

## A declined split layout can shade the source's old slot
- where: src/react/dnd/useDropPreview.ts:119 (splitPreviewStyle)
- scenario: In a two-column grid with a visible source, a custom split resolver names a lifecycle-visible child assigned to column 4, outside the grid's cap. The engine can accept the structural intent, but layout has no slot for that child even after removing the source and returns the base placements with `isPreview: false`. The default layout preview still has `laidOut: true`, so the shade uses the source's unchanged rect even though no prospective half was produced.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: the requested preview mode is treated as evidence of a successful layout
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
