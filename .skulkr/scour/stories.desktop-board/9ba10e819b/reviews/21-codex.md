## Zooming a window leaves covered move and resize handles in the Tab order
- where: src/react/stories/DesktopControls.stories.tsx:33 (STRATEGIES.desktop.layout)
- scenario: Zoom Notes to fill the desktop and tab through its controls. Mail and Palette are entirely behind Notes, but their move and resize handles still receive keyboard focus and can move or resize the hidden windows. The story removes covered click buttons while leaving the other covered affordances operable.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: occlusion filtering only applies to click affordances
- confidence: sure

## Two overlapping windows can fully cover a close button that remains in the Tab order
- where: src/react/stories/DesktopControls.stories.tsx:34 (STRATEGIES.desktop.layout)
- scenario: Put the lights on the end side. Place Palette over the left half of Notes' Close button, then Mail over the right half, aligning their side edges within the button. Together the higher windows cover the entire button. The story still renders a focusable Close button because neither window alone covers it.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: testing each covering rectangle independently
- confidence: sure

## Dropping on the visible front title bar can send a pane to the covered back window
- where: src/react/stories/DesktopOverlap.stories.tsx:84 (CHROME)
- scenario: With the initial window positions, drag a tray pane over the left part of Front's title bar where it covers Back's strip body. Front registers only its body as a target. Back's body is the only eligible window target there, so the drop joins Back even though Front is the window the pointer is visibly over. The story promises the top window wins in the overlap.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: title bars excluded from registered window drop bounds
- confidence: sure

## A touch long press can open inspection while the board is trying to start a drag
- where: src/react/stories/ExoticBoard.stories.tsx:799 (CardFace)
- scenario: On a touch browser that emits a contextmenu event for a long press, hold a hand card to drag it. The card's React handler opens the modal for that event. The hold gesture's contextmenu listener runs later at the window and only prevents the browser menu, so it cannot prevent the story from opening the modal over the drag. The same unconditional handler is on attached aura tabs.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: inspection treats the touch hold as an inspection request
- confidence: likely

## The board directs players to drop the opening aura onto targets that refuse it
- where: src/react/stories/ExoticBoard.stories.tsx:1274 (DuelBoard)
- scenario: The opening hand deliberately includes an aura. After turning enough lands, follow the story's instruction and drag the aura onto either of your bands. Both band policies reject it regardless of available mana. The working gesture is to drop onto one of your units on the table, which the directions never mention.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: generic instructions omit the aura's required target
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 5 findings, files read: 4 -->
