## The top of the hand's drop dock can land a card in Your lands
- where: src/react/stories/ExoticBoard.stories.tsx:982 (YourHand)
- scenario: On a wide board at an ordinary desktop height (for example, a 1440×1000 viewport), drag a card from Your units into the top few pixels of the hand dock, near its horizontal center. The dock starts 22 px above the band reserved for it, while the gap between the tableau and the reserved band is only 6 px. After the tableau's 4 px padding, the fitted Your lands target still extends into the top of the dock. The deeper Your lands target wins there and takes the card. Dropping inside the hand dock should return it to the hand.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-board.css
- size: design
- cause: the hand's drop bounds rise independently of its reserved layout band
- confidence: likely

## Keyboard close and reopen lose their focus handoff in a shadow root
- where: src/react/stories/DesktopControls.stories.tsx:232 (ControlsDesktop)
- scenario: Mount WindowControls in a shadow root and press Enter on Close notes in hide or unregister mode. The document's active element is the shadow host, so the close handler never schedules focus for Reopen notes. Tabbing to Reopen notes and pressing Enter also fails to return focus to the window, because the check at line 359 reads the document's active element again.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopControls.stories.tsx
- size: line
- cause: focus checks read the document instead of the containing shadow root
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 2 findings, files read: 4 -->
