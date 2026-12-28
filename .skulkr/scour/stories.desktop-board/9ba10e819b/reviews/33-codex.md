## Swiping over your lands starts a drag instead of scrolling the story
- where: src/react/stories/ExoticBoard.stories.tsx:437 (makeStore)
- scenario: On a touch device, swipe vertically over a card in Your lands to scroll the story. This band enables whole-card reorder with the default touch behavior, so its card wrapper sets `touch-action: none` and a swipe can start a drag. The same swipe over Your units or Your hand scrolls until the user holds a card to drag it.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing hold-to-drag config on the lands band
- confidence: sure

## An aura can move from the hand to the field without paying its cost
- where: src/react/stories/ExoticBoard.stories.tsx:279 (canPlay)
- scenario: Pay to attach an aura to a unit, return the unit with its aura to Your hand, then drag the aura tab directly onto another field unit while the mana pool is empty. The drop accepts and the move listener charges nothing because the aura's immediate parent is a card. Moving that same tab into the hand row before playing it requires mana. Both paths bring the aura out of the hand, so admission and payment should use the source's owning band.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: admission and payment check the immediate parent instead of the owning band
- confidence: likely

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 2 findings, files read: 4 -->
