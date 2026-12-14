## Closing a minimized window in confirm mode hides the confirmation buttons
- where: src/react/stories/DesktopControls.stories.tsx:115 (chrome)
- scenario: Select Confirm, minimize Mail, then click its close light. The desktop keeps the title-bar controls available on the shaded window, but the confirmation appears in its clipped body. The user has to restore Mail before they can answer the close request.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: confirmation rendered inside the shaded body
- confidence: sure

## Changing the close action can leave an old confirmation on a reopened window
- where: src/react/stories/DesktopControls.stories.tsx:143 (ControlsDesktop)
- scenario: Request a close in Confirm mode, then switch the story control to Hide or Unregister and press the same window's close light again. Reopen the window. Its old confirmation reappears even though the second close already resolved the request.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: direct close paths leave the pending confirmation ID set
- confidence: sure

## Two split preview stories share one native radio group
- where: src/react/stories/DropOnEdge.stories.tsx:139 (SplitOnDrop)
- scenario: Render two SplitOnDrop instances in the same comparison page. Choosing Element in the second instance unchecks the selected radio in the first, whose preview remains in its original mode. Each instance should show its own active mode.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: shared radio name without separate form ownership
- confidence: sure

## The opening deal removes undealt cards from the library
- where: src/react/stories/ExoticBoard.stories.tsx:186 (deal)
- scenario: Load the board and draw until the library is empty. Cards passed over while matching a row's allowed kinds, or lying between selected opening-hand cards, never appear. The count and draw cursor use the suffix after the last inspected index, so skipped cards are consumed even though the deal says the rest stay in the deck.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: one cursor tracks both cards inspected and cards removed
- confidence: sure

## Costed cards can be played with an empty mana pool
- where: src/react/stories/ExoticBoard.stories.tsx:1078 (DuelBoard)
- scenario: With zero mana, drop the opening hand's unit into your field, or attach its aura to an eligible unit. Both moves are accepted and the card stays played. The listener calls spend only after the move, when an insufficient balance leaves the pool at zero.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: affordability is never checked by the drop policies
- confidence: sure

## An aura can be played directly into a table row
- where: src/react/stories/ExoticBoard.stories.tsx:787 (Band)
- scenario: Drag the opening hand's aura onto an unoccupied part of your lands or field. The target accepts it as an ordinary row card even though the board's attachment rule says an aura is played onto a unit.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: row acceptance checks ownership without checking aura kind
- confidence: sure

## Dragging a resting aura tab moves its host unit
- where: src/react/stories/ExoticBoard.stories.tsx:650 (AuraSlot)
- scenario: Attach an aura, then drag the visible tab toward the hand or another unit. The resting tab has no drag handle and the unit's reorder wrapper receives the press, so the unit becomes the drag source. The hand policy would also reject the aura itself because its direct parent is the unit rather than a player band.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: resting attachments lack their own drag source and drop ownership is checked only one level up
- confidence: sure

## A quick double-click on a land credits mana twice for one turn
- where: src/react/stories/ExoticBoard.stories.tsx:718 (CardFace)
- scenario: Click one of your untapped lands twice before its 220 ms animation reaches 45 degrees. Both clicks request a turn to 90 degrees and both credit mana. When the card settles there is one tapped land and two mana; turning it back only debits one.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: game updates use the interpolated angle as the logical tap state
- confidence: sure

## Moving tapped lands out of the land row lets their mana be counted repeatedly
- where: src/react/stories/ExoticBoard.stories.tsx:720 (CardFace)
- scenario: Tap a land in your land row, drag it to your hand, untap it there, then return it to the land row and tap it again. Mana accumulates each cycle because untapping in hand leaves the first credit in the pool.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: mana credits have no source tracking across moves
- confidence: sure

## The lightbox allows keyboard actions on the board behind it
- where: src/react/stories/ExoticBoard.stories.tsx:1017 (Lightbox)
- scenario: Focus a card, open its lightbox with a context-menu action, and press Enter or Tab. The overlay leaves focus on the board and its controls remain in the tab order, so keyboard input can turn a card or reach other controls through the modal.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: modal markup has no focus management or background isolation
- confidence: sure

## Files read
src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 10 findings, files read: 3 -->
