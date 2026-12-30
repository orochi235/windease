## Delayed footprint transitions stay active when their duration is zero
- where: src/react/zoomed-footprint.ts:284 (Footprint.holdTransitions)
- scenario: Give an in-flow fitted container `transition: margin-right 0s 200ms` and zoom out. Changing the footprint margin starts a transition that holds the old value during the positive delay. The duration-only guard leaves that transition active, so layout reads the old margin and siblings or scroll extents retain the old footprint during the delay.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transition delay omitted from the early exit
- confidence: sure

## A zoomed container misses style changes driven by its own descendants
- where: src/react/stylesheet-watch.ts:270 (watchComputedStyle)
- scenario: In a zoomed-out container, use `.container:has(.editor.expanded) { margin-right: 24px }` and toggle the editor's expanded class from its own component. The class mutation is inside the watched box and is discarded. Its border-box size and its parent's can stay constant, so ResizeObserver stays silent and the footprint's inline important margin keeps covering the changed author margin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant mutations filtered even when they change computed layout style without changing observed sizes
- confidence: sure

## A skewed overflow frame drops an axis-aligned clip edge
- where: src/react/workspace-measure.ts:226 (measure)
- scenario: Place two workspace roots side by side inside a short wrapper with `transform: skewX(15deg); overflow-x: visible; overflow-y: clip`. Let the roots extend below the wrapper. The skew preserves horizontal top and bottom clip edges, but the measurement treats a one-axis clip under any non-quarter-turn matrix as unbounded on both axes. The workspace's vertical seam remains operable below the wrapper where neither root is visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip-axis detection treats skew like a general rotation
- confidence: sure

## Keyboard checkbox changes can leave the zoomed footprint stale
- where: src/react/stylesheet-watch.ts:280 (watchComputedStyle)
- scenario: Put a checkbox immediately before a fitted, zoomed-out container, and use `input:checked ~ .container { margin-right: 24px }`. Focus the checkbox, let that update settle, then press Space. Its checked property changes without an attribute mutation or pointer event. The margin overlay masks the new author margin, so the observed boxes need not resize and the footprint never rereads that margin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: style-state listeners omit input and change events
- confidence: sure

## Keyboard reveal can finish on a pane before it has a usable box
- where: src/react/reveal-focus.ts:233 (revealAndFocus)
- scenario: Reveal a focusable panel without a FocusProvider and let its wrapper open with a CSS width transition starting at zero. The direct DOM search accepts the zero-width wrapper as visible, ends the handoff, and focuses it immediately. With a FocusProvider, the same wrapper is rejected until its client rect has positive width and height.
- evidence: read
- severity: low
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: the direct DOM search omits the shared wrapper eligibility check
- confidence: sure

## A reveal misses a caret move that occurs while the show transaction delivers events
- where: src/react/reveal-focus.ts:168 (revealAndFocus)
- scenario: A show listener gives focus to a persistent outside toolbar button, then another listener blurs that button during the same commit. The reveal sees the body after show returns and starts the handoff, even though the host already took the caret. The same focus movement after the show call cancels the handoff through the focusin listener.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus listeners attach only after show has delivered its events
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

<!-- done: 6 findings, files read: 12 -->

