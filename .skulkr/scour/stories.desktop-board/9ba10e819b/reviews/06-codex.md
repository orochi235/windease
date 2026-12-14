## Removing Minimize can leave a window shaded after Zoom restores its size
- where: src/react/stories/DesktopControls.stories.tsx:90 (useControlsStore)
- scenario: Zoom Notes, minimize it, and turn off Minimize in the story controls while leaving Zoom enabled. The config effect leaves the window shaded because Zoom is present. Pressing Zoom now takes the restore-size branch and leaves it shaded at its old width. The window should regain its body when the story removes its minimize toggle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zoom presence treated as a guarantee that the next click unshades
- confidence: sure

## Untapping a land can remove mana already accounted for by a different land
- where: src/react/stories/ExoticBoard.stories.tsx:929 (useGameState)
- scenario: Tap two lands of the same mana type, then play a card that spends one of those two pips. Both lands remain in the credit map after `spend`. Untap the land whose contribution was consumed and the readout loses the remaining pip from the other land. A land with a spent contribution should leave the remaining contribution alone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: spending changes type totals without consuming individual land credits
- confidence: sure

## Two quick clicks on a card can produce only one turn
- where: src/react/stories/ExoticBoard.stories.tsx:944 (useGameState)
- scenario: Click an upright land in Your lands twice before its first animation crosses 45°. Both clicks choose 90°, leaving the land sideways with one mana credited. The second click should undo the first turn and its mana credit. The inverse sequence can also leave the card upright after two clicks on a tapped land.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: toggle reads the interpolated angle instead of the requested target
- confidence: sure

## Activating an aura tab as a button does nothing
- where: src/react/stories/ExoticBoard.stories.tsx:706 (AuraTab)
- scenario: Attach the opening hand's aura, focus its tab button, and press Enter or Space. The browser activates the button, but the story opens the card details only on a context-menu event. Ordinary button activation should open the same details.
- evidence: read
- severity: low
- fix:
- size: line
- cause: aura button action is bound only to contextmenu
- confidence: sure

## A crowded table band accepts cards that its fitted frame can hide
- where: src/react/stories/ExoticBoard.stories.tsx:804 (Band)
- scenario: Keep drawing and playing zero-cost lands into Your lands. The strip stops compressing at a 34px step and eventually places the trailing cards beyond the 700px logical viewport. The drop still succeeds, but the fitted frame clips the excess and offers no scrolling, so cards can disappear from the playable row. The band should keep accepted cards reachable or refuse drops it cannot show.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: accepted strip overflow is clipped by a fitted frame
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 5 findings, files read: 3 -->
