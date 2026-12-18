## A destroy bury throws when a descendant is destroy-locked
- where: src/layout/seam-bury.ts:200 (commitBury)
- scenario: A headless host arms a destroy bury on a group, then a child of the group becomes destroy-locked before release. Calling the exported commit helper throws LockedError from unregisterNode instead of returning false as documented for a refused action. The hide path already reports refusals with false.
- evidence: read
- severity: medium
- size: function
- cause: destroy path skips refusal checks
- confidence: sure

## A stale hide capture can restore sizes to replacement panes
- where: src/layout/seam-bury.ts:215 (commitBury)
- scenario: A host captures panes A and B and resizes both. During the drag the app removes B and mounts a new pane with the same ID in the same parent and a different initial size. A hide commit for A takes the new B's ID and parent as proof it is the resized pane and overwrites the replacement's size and share with the old B's values.
- evidence: read
- severity: medium
- size: function
- cause: captured panes tracked by ID alone
- confidence: sure

## A content-height shelf pane can alternate between placed and withheld when turned
- where: src/layout/shelf.ts:129 (shelfStrategy.layout)
- scenario: Use a React shelf with rotate enabled and overflowMode set to 'unplaced' in a 100×128 viewport. Give a wrapping panel sizing.h = 'content' and a preferred size of 120×25. When the content measures 120×25, the shelf places it turned at 25×120. The React measurement box inherits the 25px placement width. If the text measures 150px high at that width, the shelf withholds it because neither 25×150 nor 150×25 fits. The withheld width hint restores the 120px wrapping width, so the next measurement places it turned again and the cycle repeats. The content measurement for a quarter-turned panel should use its pre-turn width.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: rotation swaps the width used by the content probe
- confidence: likely

## Scroll can leave only an offscreen fragment of a frozen-band-clipped seam
- where: src/layout/sticky.ts:167 (clipUnderBands)
- scenario: A grid column seam spans y=0–200. The view is scrolled to y=100–200, and a frozen column pane that overlaps the seam on x covers y=90–150. Clipping keeps y=0–90 because it is the longer fragment in layout space. The viewport clips that entire fragment, making the seam unusable by pointer even though y=150–200 is visible and unobstructed. Fragment selection needs to account for the visible interval.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: fragment selection ignores viewport bounds
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 5 -->
