## A screen-space preview stays mapped to the old position after the destination scrolls
- where: src/react/container-layout/layout.ts:310 (useDropContainerLayout)
- scenario: During a live preview in a scrollable destination, scroll its wrapper with the wheel while the pointer is stationary and away from the auto-scroll ramp. The observed offset produces a new host layout, so the commit guard skips converting the unchanged screen-space preview and the preview strategy keeps getting the cursor in the old layout coordinates until the drag controller emits another sample. The preview should follow the same screen point through the scroll.
- evidence: read
- severity: medium
- size: function
- cause: remapping treats scroll updates as preview-driven layout changes
- confidence: likely

## A stylesheet transform marked important prevents pan and zoom
- where: src/react/container-layout/styles.ts:66 (viewedStyle)
- scenario: Put a class with `transform: rotate(5deg) !important` on a Container and set its view scale to 2. The class transform is sampled, but the composed transform is written as an ordinary React inline declaration. The class wins the same property again, displaying the box at its original scale while layout.view reports scale 2. Both transforms should apply.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts, src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: generated view shares a cascade slot with the authored transform
- confidence: sure

## A Zone drops its explicit view when fit has no designed viewport
- where: src/react/container-layout/binding.ts:209 (useViewBinding)
- scenario: Render a Zone using the documented Container fit contract with `fit="contain"` and `view={{ x: 20, y: 6, scale: 2 }}` but no fixed viewport, or remove a fixed viewport while switching to measured sizing. The Zone passes the unusable fit through, so the binding resets the view to identity and the shell still creates a fitted clipping frame. Container with the same props keeps the supplied view and skips the frame, as its view test asserts.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: the Zone applies fit without checking for a designed viewport
- confidence: sure

## An authored zoom makes negative overflow unreachable
- where: src/react/container-layout/overflow.ts:44 (scrollExtentStyle)
- scenario: Put a Container desktop in an LTR scroll wrapper and set `style={{ transform: 'scale(2)', transformOrigin: '0 0' }}`. A pane whose left edge is at layout x = -40 draws 80 pixels left of the desktop's origin, but the generated margin reserves only 40 pixels because the explicit view is identity. At scrollLeft 0 the wrapper still clips 40 pixels of that pane. The leading margin should reserve the drawn overflow in the wrapper's coordinates.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: leading overflow accounts only for the view scale
- confidence: sure

## The reported visible rectangle counts the generated overflow margin as scrolled content
- where: src/react/container-layout/binding.ts:229 (useScrollOffset)
- scenario: Open a desktop in an LTR scroll wrapper with 60px of negative horizontal overflow and view scale 1. The generated left margin moves the box right 60px and the origin hook scrolls the wrapper 60px to align layout x = 0 with its left edge. The scroll binding reports the wrapper's raw offset, so layout.visible.x is 60 even though the visible layout starts at 0. Code drawing sticky panes or an overlay from layout.visible consequently uses the wrong origin.
- evidence: read
- severity: medium
- fix: src/react/container-layout/overflow.ts, src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx, src/container-host/dom.ts
- size: design
- cause: scroll is measured from the wrapper origin instead of the layout origin
- confidence: sure

## Files read

src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts

<!-- done: 5 findings, files read: 6 -->
