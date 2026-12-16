## Closing a pane from the keyboard drops focus off the seams
- where: src/react/stories/CustomSeam.stories.tsx:190 (GripSeam)
- scenario: Tab to the seam between Editor and Terminal, press Left until Editor arms, then press Enter → destroying Editor removes the focused seam keyed to Editor, and focus falls back to the document. The remaining seam is still available for resizing and should receive focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no focus handoff when the focused separator is removed
- confidence: sure

## Two touch drags can try to destroy Editor twice
- where: src/react/stories/CustomSeam.stories.tsx:106 (GripSeam)
- scenario: With two fingers, push the Files–Editor seam right and hold it armed, then push the Editor–Terminal seam left and release that finger to close Editor. The first grip survives because its key belongs to Files. Releasing the first finger without moving it tries to unregister the already removed Editor and throws. The first gesture should cancel when its pane pair changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an armed gesture outlives its pane pair, and the destroy-lock check accepts a missing node
- confidence: sure

## Dropping the only card in a lane back in place changes its future position
- where: src/react/stories/CustomStrategy.stories.tsx:76 (boardDropIntent)
- scenario: Move Audit a few pixels and drop it back in its Now row. The source is filtered out of the rects and Now has no other occupants, so the resolver appends Audit after Payroll and Taxes in the board's child order. Audit looks unmoved, but the readout changes, and flipping Audit to Later now puts it last instead of first. A drop that preserves its lane position should preserve its existing child-order slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a lane with no remaining rects resolves to the end of the whole board
- confidence: sure

## The final pointer sample can animate panes after the custom grip stops
- where: src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)
- scenario: Release the pointer a few pixels beyond the last move event while resizing within the allowed range. The release handler samples the extra displacement and immediately reports the gesture inactive. The grip paints at the final position, but the pane wrappers can animate that last change using the Container's 150 ms settle transition. The final sample should paint as part of the direct resize.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: custom active callback drops the final-resize signal used by the default handle
- confidence: likely

## Fit zoom can jump away from the cursor after keyboard focus scrolls the frame
- where: src/react/stories/Desktop.stories.tsx:626 (FitDesktop)
- scenario: Set Fit to pan at a 256 px frame width, then Tab to a title or seam handle on the right that extends past the clipped frame. The browser can scroll the overflow-hidden frame to expose the focused handle. Ctrl-wheel over it then computes the zoom anchor from the border box without adding the frame's scroll offset, so the desktop point under the mouse shifts as the zoom changes. The cursor should stay over the same desktop point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom anchor ignores the frame's browser-managed scroll offset
- confidence: likely

## Behavior describes icon minimization as rolling up the window
- where: src/react/stories/Desktop.stories.tsx:369 (BehaviorZone)
- scenario: Select icon minimization and press the enabled minimize button. The window moves to the icon shelf rather than rolling up as the instruction above describes. The instruction should identify the action for the selected minimization mode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimization instructions are hard-coded to shade mode
- confidence: sure

## Raise Policy counters expose the count as the whole button name
- where: src/react/stories/Desktop.stories.tsx:453 (RaiseWindow)
- scenario: Tab through the three counter buttons with a screen reader. Each begins as “0, button,” and after activation its name becomes “1.” The focused control should have a name that describes pressing the counter and identifies its window, with the count available separately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric output doubles as the action label
- confidence: sure

## Files read
src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 7 findings, files read: 5 -->
