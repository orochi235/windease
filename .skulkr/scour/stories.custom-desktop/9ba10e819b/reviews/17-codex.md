## A custom seam can close a pane another grip has pulled away from its floor
- where: src/react/stories/CustomSeam.stories.tsx:168 (GripSeam)
- scenario: On a touchscreen, hold the Files grip past Editor's minimum until Editor arms. With another finger, drag the Editor grip right to widen Editor again, then lift the first finger without moving it horizontally. The first grip skips the release sample and commits its old candidate even though Editor is no longer at its floor.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: independent grips retain stale arming across changes to their shared pane
- confidence: sure

## Keyboard close can drop focus out of the custom seam demo
- where: src/react/stories/CustomSeam.stories.tsx:196 (GripSeam)
- scenario: Tab to the Editor–Terminal separator, press Left until Editor arms, then press Enter. Destroying Editor removes the focused separator because its ID is keyed to Editor. The Files–Terminal separator survives, but focus falls back to the document instead of following the remaining separator.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: no focus handoff when a keyboard commit removes its own grip
- confidence: sure

## Dragging the only card in a lane can change the board's saved order without moving the card
- where: src/react/stories/CustomStrategy.stories.tsx:70 (boardDropIntent)
- scenario: Start with Audit alone in Now and Payroll and Taxes in Later. Drag Audit down within Now. With Audit excluded from the measured siblings, there are no Now matches and the resolver appends Audit after Taxes. Audit remains at the top of Now, yet the Board readout and next saved snapshot change order. With no same-lane peer, a same-board drop should preserve Audit's original slot.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: the empty-lane fallback uses the end of the whole board for a reorder
- confidence: sure

## Ctrl-wheel can shrink the entire fitted desktop below one pixel
- where: src/react/stories/Desktop.stories.tsx:630 (FitDesktop)
- scenario: In pan mode, Ctrl-scroll down by 1,400 CSS pixels, which a sustained wheel or trackpad gesture can produce. The initial 0.5 scale becomes about 0.00046, so the full 1024px desktop is less than half a pixel wide and its windows and grips become unusable. Bound the zoom to a usable minimum.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: unbounded multiplicative wheel zoom
- confidence: sure

## The raise-policy demo's counter buttons have no action name
- where: src/react/stories/Desktop.stories.tsx:453 (RaiseWindow)
- scenario: Tab through the demo with a screen reader. Each counter button initially has the accessible name "0" and changes to "1" after activation. The number alone gives no indication that pressing the button increments the count, and all three controls start with the same name.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: the current count is the button's only label
- confidence: sure

## Files read
src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 5 findings, files read: 5 -->
