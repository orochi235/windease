## A scrolled workspace loses seams that enter the viewport
- where: src/react/workspace-measure.ts:281 (measure)
- scenario: Give a 300px-wide workspace horizontal overflow scrolling and put a seam at content x=450. Scroll right by 300px so both adjacent edges are visible. The resize rects retain their content coordinates, but both endpoint clips still end at x=300. The seam is suppressed even though its edges are now visible around viewport x=150.
- evidence: read
- severity: medium
- fix: src/react/workspace-measure.ts
- size: function
- cause: clip budget uses the unscrolled content box while seam geometry uses scroll-content coordinates
- confidence: sure

## Keyboard toggles can leave a container using stale CSS direction
- where: src/react/stylesheet-watch.ts:280 (watchComputedStyle)
- scenario: A fixed-size container uses a rule such as `.container:has(input:checked) { direction: rtl; }`. Focus the checkbox, then press Space after focus has settled. The live checked state changes without an attribute mutation, pointer event, or box resize. The overflow adapter's cached writing axes stay LTR even though the CSS direction is RTL.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts
- size: line
- cause: computed-style subscription omits form state events
- confidence: sure

## Zooming out shifts an RTL flex item away from its authored start
- where: src/react/zoomed-footprint.ts:249 (Footprint.settle)
- scenario: Put a 400px-wide, non-shrinking scroll container first in an RTL flex row and zoom it to 0.5. Its margin-right goes from 0 to -200px. The flex row starts at the right, so that change moves the item's top-left 200px right before its top-left-origin transform runs. Its drawn box moves and can extend past the row instead of retaining its authored origin while releasing the extra space.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: end-margin adjustment always writes the physical right and bottom margins
- confidence: sure

## A delayed zero-duration width transition can corrupt the footprint measurement
- where: src/react/zoomed-footprint.ts:284 (Footprint.holdTransitions)
- scenario: A zoomed-out flex container has `transition: width 0s 200ms`. A footprint update needs to freeze the width after changing margins. The transition guard returns early because the duration is zero, but the positive delay still holds the old width for 200ms. Footprint measurement and layout can see that stale width until the delay completes.
- evidence: read
- severity: low
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: transition guard ignores positive delays
- confidence: likely

## Footprint teardown changes the precedence of authored logical margins
- where: src/react/zoomed-footprint.ts:76 (StyleOverlay.strip)
- scenario: An LTR flex item has inline `margin-left: 12px; margin-inline-start: 24px` in that order. Before zoom, its left margin resolves to 24px. The footprint holds the physical left margin. When zoom ends, stripping it removes `margin-left` and appends the saved declaration after `margin-inline-start`, making the resolved margin 12px and leaving the item shifted.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: design
- cause: overlay saves declaration values without preserving declaration order
- confidence: sure

## Descendant class changes can leave the frame using stale writing axes
- where: src/react/stylesheet-watch.ts:274 (watchComputedStyle)
- scenario: A fixed-size container switches direction with `.container:has(.rtl) { direction: rtl; }`. An editor inside the container independently toggles its `rtl` class. The watcher drops the descendant's class mutation and the fixed-size container does not resize. The overflow layer continues reading its cached LTR axes after CSS switches the box to RTL.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: descendant mutation filter excludes relational selector inputs
- confidence: sure

## Keyboard reveal can finish on a zero-sized pane without a focus binding
- where: src/react/reveal-focus.ts:236 (revealAndFocus)
- scenario: Use the built-in keyboard reveal handle without a focus binding and have the revealed panel mount at zero width before its CSS opens it to a usable size. The unbound lookup accepts the zero-width wrapper as soon as it mounts, sets store focus, and ends the handoff. The bound lookup rejects that same wrapper until its box has positive width and height.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts, src/react/focus/domFocusAdapter.ts
- size: function
- cause: unbound reveal bypasses the focus wrapper's positive-size check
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
