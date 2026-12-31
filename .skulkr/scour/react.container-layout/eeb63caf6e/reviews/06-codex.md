## Replacing a strategy registry can notify an ancestor layout during React render
- where: src/react/container-layout/layout.ts:186 (useDropContainerLayout)
- scenario: During an accepted drag preview on a parent Container in a store without a collapse policy, replace the registry for a measured nested strip configured with overflowMode: unplaced. The render-time memo seeds the detached replacement via setViewport. That setter calls nestedHostChanged, and the parent host rechecks its cached preview. With a trial outcome and no collapse row to compare, recheck invalidates the parent and synchronously notifies its subscribers while the nested component is rendering. Seeding the replacement should leave the committed parent alone until the replacement attaches.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: detached viewport initialization publishes host changes
- confidence: sure

## Pan and zoom discard an explicitly inherited transform
- where: src/react/container-layout/styles.ts:54 (viewedStyle)
- scenario: Put a non-fitted Container with style={{ transform: 'inherit' }} under a wrapper with transform: rotate(10deg). The box inherits the rotation before zooming. Give it a non-identity view and viewedStyle filters out inherit and replaces it with the view transform alone. The box loses its own inherited 10-degree rotation instead of composing the resolved rotation with the view.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: function
- cause: authored CSS-wide keyword treated as absence of a transform
- confidence: sure

## Fitting exposes a class transform that inline transform none had overridden
- where: src/react/container-layout/scoped-styles.ts:127 (useScopedStyles)
- scenario: A Container has a class that rotates it and style={{ transform: 'none' }} to turn the rotation off. Fit a designed 400px viewport into a 200px frame. The inline none goes onto the frame, the class remains on the inner box, and the class rotation is sampled and composed into the fitted view. The inline override should still disable the rotation.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts
- size: function
- cause: frame split separates competing transform declarations
- confidence: sure

## The inline overflow fallback scrolls immediately while the generated margin animates
- where: src/react/container-layout/overflow.ts:234 (useOverflowExtent)
- scenario: Render an overflow-scrolling Container without the baseline stylesheet, with style={{ transition: 'margin-left 300ms' }} and a desktop item that moves far enough left to increase an existing generated margin from 40px to 80px. The fallback returns the new margin as a React inline style. React writes it before the layout effect and the transition hold only covers the probe and custom property writes. useOverflowOrigin scrolls by 40px immediately while the inline margin is still animating, so stationary panes visibly move. The fallback should keep the margin and scroll offset in step like the stylesheet path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition hold omits React-owned fallback margin
- confidence: likely

## Fitted self-alignment uses the frame's direction instead of the container's class direction
- where: src/react/container-layout/styles.ts:250 (splitFrameStyles)
- scenario: In an LTR grid, put a fitted Container with a class that sets direction: rtl and style={{ justifySelf: 'unsafe self-start', marginInlineStart: 20 }}. The margin resolves to the right using the box's computed direction, but justify-self moves to the LTR frame and self-start aligns the frame on the left. Both declarations should use the item's RTL direction.
- evidence: read
- severity: low
- fix: src/react/container-layout/overflow.ts, src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: computed writing axes are used only for edge declarations
- confidence: sure

## An important class transform suppresses the entire pan and zoom
- where: src/react/container-layout/styles.ts:65 (viewedStyle)
- scenario: Give a Container a class styled with transform: rotate(5deg) !important and set view={{ x: 40, y: 0, scale: 2 }}. The class transform can be sampled but the combined transform is emitted as an ordinary inline declaration, so the important class rule wins and the layout is neither moved nor zoomed. The host reports the requested view even though the box never displays it.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: design
- cause: generated view shares a CSS property with a higher-priority rule
- confidence: sure

## Files read

src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts

<!-- done: 6 findings, files read: 6 -->
