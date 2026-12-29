## The overlap desktop ignores its declared 440 × 400 size
- where: src/react/stories/DesktopOverlap.stories.tsx:119 (DropOnTop)
- scenario: Open the story in a host of a different width or one with an auto-height parent → the desktop takes the host's width and resolves its height against the host, while Back, Front and Tray still use the fixed coordinates for the 440 × 400 surface. In an auto-height parent, the absolute-positioned windows contribute no height and the hint can start at the top of the desktop rather than below the tray.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopOverlap.stories.tsx, src/react/stories/desktop.css
- size: line
- cause: Container's inline percentage dimensions override the story's class dimensions
- confidence: sure

## The hand's drop outline tracks the placeholder instead of the live dock
- where: src/react/stories/ExoticBoard.stories.tsx:928 (Band)
- scenario: Drag one of your field cards back to your hand → the accepted-drop outline is painted around the placeholder at the bottom of MAIN, while the actual drop dock is positioned 22px above the bottom by .xb-hand-dock. The feedback is offset from the target, leaving a highlighted strip at the bottom where the hand cannot receive a drop.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx, src/react/stories/exotic-board.css
- size: function
- cause: hover classes are applied to the space reservation instead of the registered drop surface
- confidence: sure

## A crowded aura row can lose its append drop position
- where: src/react/stories/ExoticBoard.stories.tsx:730 (AuraSlot)
- scenario: Use Draw and the mana pool to attach thirteen auras to one upright unit, then drag another aura to the unit's right edge → the 13th tab's midpoint is at least 108 logical pixels from the left, beyond the 107px-wide card. The live target has no scroller and refuses cursor positions outside its bounds, so the midpoint test always inserts before an existing tab. The resting row scrolls, but it is removed for the duration of the drag.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx, src/react/stories/exotic-board.css
- size: function
- cause: unscrollable drop target uses midpoints beyond its reachable width
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 3 findings, files read: 4 -->
