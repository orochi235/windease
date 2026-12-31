## Keyboard-driven control state leaves computed layout styles stale
- where: src/react/stylesheet-watch.ts:280 (watchComputedStyle)
- scenario: A zoomed container's flex parent uses `:has(input:checked)` to switch its gap or alignment. With the checkbox focused, press Space to toggle it. This changes the checked property, without an attribute mutation, focus change, pointer event, or necessarily any border-box resize. The footprint keeps measurements from the old layout. A computed transform on a viewed container driven by the same selector likewise stays stale when the selector changes the transform without resizing a box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keyboard activation changes CSS selector state without an observed event
- confidence: sure

## Zooming out moves a centered flex item away from its original top edge
- where: src/react/zoomed-footprint.ts:241 (Footprint.settle)
- scenario: Put a 100px-tall viewed container in a horizontal flex scroller 300px tall with `align-items: center`, and zoom it to 0.5. The item starts at y=100. The -50px bottom margin makes its outer cross size 50px so flex centers it at y=125, and the transform draws from there. The footprint promises to keep the box's place while only the drawing shrinks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: negative cross-axis margin changes flex alignment
- confidence: sure

## Restoring a zoomed item's margin can change which authored declaration wins
- where: src/react/zoomed-footprint.ts:76 (StyleOverlay.strip)
- scenario: An LTR flex item uses inline `marginLeft: 8` followed by `marginInlineStart: 24`. Its original left margin is 24px. Zooming out overlays `margin-left`. Stripping the overlay removes that declaration and appends the saved `margin-left: 8px` after `margin-inline-start`. The left margin is now 8px, and remains 8px after zoom returns to 1.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlay restoration loses the declaration's cascade order
- confidence: sure

## A host blur during reveal still lets the handoff take focus
- where: src/react/reveal-focus.ts:168 (revealAndFocus)
- scenario: A keyboard user activates a focused reveal button. A host listener for the newly visible pane's lifecycle transition calls `button.blur()` while the button is still mounted, for example to dismiss focus during a UI update. The transition listener runs synchronously before `show()` returns. The handoff installs its blur listener afterward and treats the now-active body as unclaimed, so the newly mounted pane later takes focus despite the host's explicit blur.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus ownership listeners start after the show callback
- confidence: sure

## A new explicit child can join the outgoing zone during a keyed replacement
- where: src/react/useNodeBinding.ts:352 (useNodeBinding)
- scenario: Put an explicitly parented panel in the first of two stable sibling host divs, with its rehoming Zone in the second. In one update add a second explicit panel to the first div and rekey the Zone in the second div. React visits the first branch's insertion effects before it processes deletions inside the second div. The new panel registers under the still-live old Zone because no pending teardown exists yet, then follows the old Zone's children to the archive. Its parent should be the replacement Zone, as it is when the Zone branch is visited first.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: child registration decides the parent before later branches process deletions
- confidence: likely

## Zooming out can stop a sticky container from sticking
- where: src/react/zoomed-footprint.ts:226 (Footprint.settle)
- scenario: In a block scroller, style a viewed Zone as `position: sticky; top: 0` and follow it with enough content to scroll. Before zooming, the display-contents wrapper creates no containing box and the Zone can stick across the scroller's content. Zoom below 1 and the wrapper becomes a grid sized to the Zone's footprint. The Zone is now a sticky grid item constrained by that short grid, so it scrolls away with the frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: footprint frame introduces a new sticky containing block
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
