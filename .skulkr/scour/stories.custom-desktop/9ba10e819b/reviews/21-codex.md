## Closing a pane with the last keyboard seam drops focus to the document
- where: src/react/stories/CustomSeam.stories.tsx:145 (GripSeam)
- scenario: Close Files with the keyboard, then use the seam between Editor and Terminal to close Editor. The focused seam disappears and the captured seam list has no surviving handle, so focus falls back to the document body. The interaction should transfer focus to a surviving target in the demo.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus handoff only searches seam handles
- confidence: sure

## Dropping a card back in the same lane slot can change its order relative to the other lane
- where: src/react/stories/CustomStrategy.stories.tsx:87 (boardDropIntent)
- scenario: Flip Payroll to Now and Audit to Later. Drag Taxes onto the lower half of Audit. Taxes is already the next Later card, so the lane looks unchanged, but the drop moves it ahead of Payroll in the readout. Flip Taxes to Now afterward and it appears before Payroll, although the earlier drag never moved Taxes to a different position in its lane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a lane-local no-op is translated into a different global seam
- confidence: sure

## Click-mode keyboard focus can land on a counter completely covered by another window
- where: src/react/stories/Desktop.stories.tsx:512 (RaiseDesktop)
- scenario: Open Raise Policy in its default click mode and tab to the win-1 counter before raising any window. The counter sits around desktop x=195–215 and y=100–125, inside the foreground win-3 rectangle (x=40–220, y=24–144). The story suppresses focus-driven raising, so the focused button and its focus indicator stay hidden until a separate activation or raise. Keyboard navigation should expose the focused control.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus suppression leaves controls in covered windows in the tab order
- confidence: sure

## Files read
src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 3 findings, files read: 5 -->
