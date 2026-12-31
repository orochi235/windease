## A stationary screen-space drop preview uses stale coordinates when the container scrolls
- where: src/react/container-layout/layout.ts:297 (useDropContainerLayout)
- scenario: Hold a drag over a scrollable container whose strategy uses the preview cursor, then scroll the wrapper with the wheel without moving the pointer. The screen sample and view retain their identities, so the preview binding never remaps the cursor. When the scroll produces a fresh layout snapshot, the commit effect also skips remapping it. The strategy keeps the layout point that was under the cursor before scrolling until the next drag sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: screen-to-layout preview mapping is keyed to the view but omits scroll
- confidence: likely

## Fitting can reactivate a stylesheet transform that an inline transform overrides
- where: src/react/container-layout/styles.ts:257 (splitFrameStyles)
- scenario: A Container with a class declaring `transform: rotate(10deg)` and `style={{ transform: 'none' }}` displays without rotation. Add a designed viewport and fit mode. The inline override moves to the frame, leaving the class transform active on the box. For a nonidentity fit, useScopedStyles even reads the reactivated rotation and composes it with the view. The fitted result should still honor the inline override.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: design
- cause: splitting declarations across elements splits their cascade
- confidence: sure

## An important stylesheet transform can suppress the entire view
- where: src/react/container-layout/styles.ts:66 (viewedStyle)
- scenario: Give a Container with a nonidentity view a class that declares `transform: rotate(10deg) !important`. The hook samples the rotation and viewedStyle produces a composite inline transform, but React writes a normal-priority declaration. The class keeps winning and the box never pans or scales, even though layout.view reports that it did. Both the authored rotation and the view should be visible.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: design
- cause: composed view is written at lower cascade priority than its input
- confidence: sure

## The inline overflow fallback scrolls before an animated margin reaches its destination
- where: src/react/container-layout/overflow.ts:234 (useOverflowExtent)
- scenario: In a tree without the baseline stylesheet, give an already visible box `transition: margin-left 200ms` and drag a desktop window far enough left to introduce a 40px leading margin. The fallback renders that margin through React's inline style, outside holdTransitions. useOverflowOrigin immediately tries to scroll by 40px while the margin is still transitioning. The layout origin moves during the animation and can remain displaced if the browser clamped the one scroll correction against the smaller initial range.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition suppression covers CSS variables but misses the inline fallback write
- confidence: likely

## Zone drops an explicit view when fit has no designed viewport
- where: src/react/container-layout/binding.ts:211 (useViewBinding)
- scenario: Render a Zone with `fit="contain"` and `view={{ x: 20, y: 6, scale: 2 }}`, without a viewport prop. The call traces that fit was ignored and then forces the identity view. Container guards the same fit request against its missing designed viewport and retains the supplied view, as verified by its view test. Zone also renders a clipping fit frame even though it cannot fit.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: the unusable fit branch discards the explicit view
- confidence: sure

## Fitted font-relative spacing misses intermediate font-size transition values
- where: src/react/container-layout/scoped-styles.ts:112 (useScopedStyles)
- scenario: Give a fitted Container a fixed designed viewport, an inline `marginLeft: '1em'`, and a class that transitions its font size from 16px to 24px. The hook converts the margin to pixels on the frame. A font-size transition on the fixed-size inner box does not resize that box, and the style watcher reads at transition events and DOM changes. The frame margin holds a sampled value and jumps when the transition ends instead of following the live em length.
- evidence: read
- severity: low
- fix:
- size: design
- cause: live font-relative value is converted to sampled pixels
- confidence: likely

## Files read

src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts

<!-- done: 6 findings, files read: 6 -->
