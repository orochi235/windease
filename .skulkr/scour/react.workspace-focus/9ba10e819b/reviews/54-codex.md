## Keyboard toggles can leave computed-style consumers using stale CSS
- where: src/react/stylesheet-watch.ts:281 (watchComputedStyle)
- scenario: With focus already on a checkbox, press Space to toggle it. An authored rule like `body:has(#rtl:checked) .fitted-box { direction: rtl }` can change a fitted Container's writing direction without changing its dimensions, any DOM attribute, or focus. The computed-style watcher misses the checked state change, so the fitted frame keeps the old direction and the old mapping of logical edges until another observed event occurs.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: form state changes omitted from watched events
- confidence: sure

## Keyboard reveal can finish while the pane wrapper still has no visible area
- where: src/react/reveal-focus.ts:233 (revealAndFocus)
- scenario: Reveal a focusable pane without a FocusProvider while its wrapper mounts at zero width or height and gains its real dimensions on a later layout. The unbound lookup accepts that first wrapper based on computed visibility alone, cancels the retry, and moves selection and DOM focus immediately. The bound lookup waits for positive dimensions so focus can land when the pane has a visible area.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts, src/react/focus/domFocusAdapter.ts
- size: function
- cause: unbound lookup skips the wrapper geometry check
- confidence: sure

## Workspace seams ignore clipping by an SVG viewport enclosing HTML roots
- where: src/react/workspace-measure.ts:295 (measure)
- scenario: Put two HTML WorkspaceRoots side by side in a 300px-wide SVG foreignObject, within a nested SVG viewport that is 120px wide with overflow hidden. If the roots meet at x=150 inside the Workspace, the viewport cuts off their shared edge, but the Workspace still draws an actionable seam there because measurement skips the SVG ancestor.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts, src/clip-box.ts
- size: function
- cause: clip measurement visits HTML ancestors only
- confidence: sure

## Zooming a floated container breaks text wrapping around it
- where: src/react/zoomed-footprint.ts:226 (Footprint.settle)
- scenario: Render a zoomable Container with a scroller and authored float: left, followed by text in the same block. At scale 1 the text wraps beside the container. Zooming out changes the display-contents frame into a block grid. The container becomes a grid item so its float stops applying and the following text starts below the grid.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: footprint frame changes the float's formatting context
- confidence: sure

## Zooming a sticky container limits its travel to its own footprint frame
- where: src/react/zoomed-footprint.ts:226 (Footprint.settle)
- scenario: Put a Container with position: sticky and top: 0 in a scrolling block above additional content. Zooming it out inserts a grid box around the sticky element. The grid area becomes the sticky containing block and only holds that element, so the container cannot follow the scrollport as it did when its frame was display: contents.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: footprint frame replaces the sticky containing block
- confidence: sure

## A fixed-size flex sibling's margin change leaves a zoomed container at the old width
- where: src/react/stylesheet-watch.ts:273 (watchComputedStyle)
- scenario: In a fixed-width flex row, zoom out a growing Container beside a fixed-width sibling that already has an inline style. Footprint freezes the Container's untransformed flex size. Increase the sibling's inline margin while keeping its border box fixed. The parent and both observed border boxes retain their sizes, and the style watcher skips the sibling's inline value edit, so the Container never recalculates how much room the sibling now takes.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts, src/react/zoomed-footprint.ts
- size: function
- cause: assumed size observations cover changes to a sibling's outer footprint
- confidence: sure

## A CSS-hidden workspace root still exposes its resize seam
- where: src/react/workspace-measure.ts:247 (measure)
- scenario: Put two visible roots side by side and hide one through an intermediate wrapper's visibility: hidden while leaving its store lifecycle visible. Its border box keeps the same dimensions, so measurement still supplies a visible endpoint and the separate workspace overlay keeps drawing a seam that can resize the invisible root.
- evidence: read
- severity: medium
- fix: src/react/workspace-measure.ts
- size: function
- cause: endpoint visibility inferred from box dimensions
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts

<!-- done: 7 findings, files read: 12 -->
