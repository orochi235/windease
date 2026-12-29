## A pending workspace reveal keeps a fallback after it becomes hidden
- where: src/react/reveal-focus.ts:220 (revealAndFocus)
- scenario: Reveal a workspace root whose focusable child is still loading, then have the host hide the root's box with CSS and mount a visible replacement for the same root while the original box stays connected → the handoff keeps searching the old box or treats the old fallback as holding the caret. It should refresh the fallback when that box stops being visible.
- evidence: read
- severity: low
- size: line
- cause: fallback validity omits visibility
- confidence: likely

## Computed-style watches miss changes made by sibling selectors
- where: src/react/stylesheet-watch.ts:104 (watchComputedStyle)
- scenario: Give a scrolling container an authored `marginInlineStart` and a rule `.rtl-toggle + .windease-zone { direction: rtl }`. Toggle the preceding sibling's class without rendering the zone → its logical margin switches sides, but the overflow hook retains the old direction and continues suppressing the left-side compensation for negative placements.
- evidence: read
- severity: medium
- size: function
- cause: attribute observation is limited to the ancestor chain
- confidence: sure

## A keyed replacement can throw a duplicate-ID error while the old binding is already unmounting
- where: src/react/useNodeBinding.ts:555 (useNodeBinding)
- scenario: Replace a keyed Zone with another instance using the same node ID in one commit. Give the old Zone a valid rehome target and a separately mounted Panel using that Zone's explicit parentId → the insertion cleanup defers teardown to a microtask, the replacement waits for the old owner, and its layout effect throws before that microtask can release the ID. The mounted replacement should be able to claim the departing binding's ID.
- evidence: read
- severity: medium
- size: design
- cause: deferred teardown is indistinguishable from a live duplicate
- confidence: sure

## A shared rotation introduces a spurious workspace resize multiplier
- where: src/react/workspace-measure.ts:295 (measure)
- scenario: Put a 200 × 400 root in a 600 × 400 workspace rotated 90 degrees, with no additional transform on the root. Both boxes are unscaled relative to each other, but the measured X gains are 400/200 and 400/600 from their screen bounding boxes. A horizontal seam size is divided by 3 when WorkspaceRoot writes its width, instead of applying the workspace-relative width directly.
- evidence: read
- severity: medium
- size: function
- cause: screen-aligned bounding-box ratios are compared across rotated boxes
- confidence: sure

## Reassigned slots leave the computed-style watch on the old composed ancestors
- where: src/react/stylesheet-watch.ts:104 (watchComputedStyle)
- scenario: Move a slotted, zoomed-out zone between two slots in one shadow tree while keeping its DOM element. Change direction or writing mode on the new slot's ancestor without changing any box dimensions → the observer still watches the original slot branch, so the footprint keeps the old margin calculation until another signal happens to trigger measurement.
- evidence: read
- severity: low
- size: function
- cause: composed ancestry is captured once
- confidence: sure

## Workspace seam clipping ignores SVG clip-path references
- where: src/react/workspace-clip-path.ts:92 (clipPathBounds)
- scenario: Put two WorkspaceRoot boxes inside an intermediate frame below Workspace, with `clip-path: url(#dock-cutout)` referencing a local rectangular SVG clipPath that hides the bottom half → measure receives no shape bounds, so the seam drawn by Workspace outside that frame can still draw and accept input in the invisible half. A local SVG clipping rectangle should constrain the same seam as an equivalent inset.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: design
- cause: URL clip sources have no resolution path
- confidence: sure

## Zoomed scrolling suppresses unrelated authored transitions
- where: src/react/zoomed-footprint.ts:213 (Footprint.holdTransitions)
- scenario: Give a scrollable container `transition: all 200ms`, zoom it below 1, then change its opacity or background on hover → those properties jump because the footprint overlay forces `transition-property: transform !important` until zoom ends. Suppressing transitions on footprint writes should preserve transitions on unrelated properties.
- evidence: read
- severity: medium
- size: function
- cause: the persistent transition overlay replaces all with transform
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
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts

<!-- done: 7 findings, files read: 13 -->
