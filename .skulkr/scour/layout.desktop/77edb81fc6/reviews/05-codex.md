## The depth control ignores shaded fallback windows
- where: src/layout/desktop/dispatch.ts:105 (dispatchDesktop)
- scenario: Use desktop over a one-cell grid with icon minimization and a depth control. Minimize a second window after filling the cell. It displays as a shade with a depth button, but clicking its button does nothing. It also cannot serve as the front or back peer for another window's depth toggle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth dispatch uses the pre-layout partition instead of the drawn window list
- confidence: sure

## An east resize moves a clamped window despite lock.move
- where: src/layout/desktop/dispatch.ts:77 (resizeWindow)
- scenario: In a 500px desktop with clamp 'all', give a move-locked 200px-wide window stored x=400. It displays at x=300. Shrink its east edge by 50px. Dispatch writes only the width, so layout shifts the west edge to x=350 and leaves the east edge at 500. The west edge should stay at 300 and the dragged edge should move to 450.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: the stored origin remains clamped against a changing extent
- confidence: sure

## Straight-edge resize handles reserve space for disabled corner handles
- where: src/layout/desktop/resize.ts:89 (edgeRect)
- scenario: Set resizable to ['e'] on a 20px-high palette with the default edgeSize. The east edge's usable length is computed as 20 minus two 10px corner reservations. No east handle is emitted, so the palette cannot be resized even though its entire east border is available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner insets are unconditional
- confidence: sure

## Corner-only resize has no keyboard operation
- where: src/layout/desktop/resize.ts:137 (resizeAffordances)
- scenario: Set resizable to ['se'] and render the built-in affordances. The southeast handle works with the pointer, but it supplies neither bounds nor travel, so the keyboard handler has no operation for any arrow key and the window cannot be resized by keyboard.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing travel axes for two-axis resize
- confidence: sure

## Mirroring one axis leaves diagonal resize cursors pointing the wrong way
- where: src/layout/desktop/mirror.ts:50 (flipAffordance)
- scenario: Use a resizable inner desktop for explicit icons and set the outer desktop's iconFrom to 'top-right'. An inner southeast handle is drawn at the southwest corner and responds to southwest resize motion, but still shows the northwest–southeast resize cursor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: diagonal cursor direction is copied across a single-axis reflection
- confidence: sure

## A scoped depth button raises its window before deciding which way to toggle
- where: src/layout/desktop/layout.ts:107 (composeDesktop)
- scenario: Wrap one desktop in another, make two explicit icons into inner windows with depth controls, and set raise to 'click' on the parent. Clicking the back window's visible depth button should bring it forward. Its scoped id starts with 'inner:', so the click renderer raises it first, then inner depth dispatch sees it at the front and sends it to the back.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/layout/forward.ts
- size: function
- cause: click behavior recognizes a raw id prefix that wrapper scoping changes
- confidence: sure

## A window with no rendered rectangle can prevent a visible depth toggle
- where: src/layout/desktop/dispatch.ts:118 (dispatchDesktop)
- scenario: Put same-layer windows A and B on screen and append C without a usable size. B is the visible front window. Clicking B's depth button treats C as front and moves B after C, leaving B visibly in front of A instead of sending it behind A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth peers include windows excluded by placement
- confidence: sure

## The depth control treats a move lock as a stacking lock
- where: src/layout/desktop/dispatch.ts:114 (dispatchDesktop)
- scenario: Give a positioned window lock.move and a depth control, with a peer in the same layer. Clicking depth leaves the window's rank unchanged, even though store.raise can change that rank and the desktop contract says lock.move holds position while pinning holds the stack slot.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: a stacking operation uses the movement permission and reorder path
- confidence: sure

## DesktopConfig omits documented desktop options
- where: src/layout/desktop/config.ts:20 (DesktopConfig)
- scenario: Annotate a desktop configuration literal with the public DesktopConfig type and set raise to 'click' or configure a wrapped shelf with inner: { gap: 4 }. TypeScript rejects these properties even though the strategy's config spec accepts them and the desktop documentation lists them.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the exported type omits the raise policy and nested config bag
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 9 findings, files read: 8 -->
