## Close confirmation is clipped when only the title bar is visible
- where: src/react/stories/DesktopControls.stories.tsx:114 (chrome)
- scenario: Set onClose to confirm, minimize Notes to a shade, then press its red close control. The close request sets the confirmation, but both answer buttons are below the title bar and clipped by the shaded window. Close and Cancel should be reachable from the visible desktop. Dragging the title bar flush with the desktop's bottom edge also hides the prompt.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopControls.stories.tsx
- size: function
- cause: confirmation rendered inside the clipped window body
- confidence: sure

## Reopening a window can revive an obsolete close confirmation
- where: src/react/stories/DesktopControls.stories.tsx:143 (ControlsDesktop)
- scenario: In confirm mode, request close on Notes. Switch onClose to hide or unregister, then press the same title-bar control and reopen Notes. The reopened window still asks “Close notes?” because the direct close path preserved the old confirmation ID. Reopening should show the window without the already superseded prompt.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopControls.stories.tsx
- size: line
- cause: pending confirmation survives direct close
- confidence: sure

## The pane body acts as a drag handle
- where: src/react/stories/DropOnEdge.stories.tsx:96 (SplitOnDrop)
- scenario: In the story on a touch screen, swipe vertically starting on a pane's body text. The DragHandle covers the whole pane and applies touch-action none, so the swipe starts a pane drag instead of scrolling the page. The story directs users to drag by the header, which should be the part that claims the gesture.
- evidence: read
- severity: low
- fix: src/react/stories/drop-on-edge.css
- size: function
- cause: drag handle wraps pane body
- confidence: sure

## The edge instructions become backwards inside the first split
- where: src/react/stories/DropOnEdge.stories.tsx:100 (SplitOnDrop)
- scenario: Drop Alpha on Bravo's top edge, then drag Charlie to the top edge of Bravo inside the new column. Both the pane and the instructions still describe that edge as a split, but the nested Container also enables splitOnDrop and has axis y. The top edge now inserts and the left or right edge splits. The instructions should describe the edges for the container receiving the drop.
- evidence: read
- severity: low
- fix: src/react/stories/DropOnEdge.stories.tsx
- size: function
- cause: gesture instructions assume every strip has axis x
- confidence: sure

## Cards with a mana cost can be played with an empty pool
- where: src/react/stories/ExoticBoard.stories.tsx:1075 (DuelBoard)
- scenario: On a fresh board, drag the opening unit from your hand to an empty part of Your units. The drop policy accepts it with zero mana, the move commits, and spend leaves the pool untouched because the cost exceeds the balance. A paid play should be refused before moving the card. The same gap lets a paid aura attach to a unit for free.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: insufficient funds checked only after the move commits
- confidence: sure

## Two fast clicks let a single land pay twice for one tap
- where: src/react/stories/ExoticBoard.stories.tsx:718 (CardFace)
- scenario: Double-click a land in Your lands fast enough for the second click to arrive before the first 220 ms turn reaches 45 degrees. Both clicks see the same untapped state, both credit mana, and both aim the turn at 90 degrees. One subsequent untap removes only one of the two credits.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: tap accounting uses the animated angle instead of the logical tap state
- confidence: sure

## Moving a land between bands lets its turn and mana credit get out of sync
- where: src/react/stories/ExoticBoard.stories.tsx:720 (CardFace)
- scenario: Tap a land in Your lands, drag it to your hand, turn it upright there, then return it to Your lands and tap it again. The hand turn never removes its credit, so one land leaves two mana in the pool while tapped once. Turning the card upright should reverse the credit from that card.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: mana changes depend on band at click time without tracking which lands paid
- confidence: sure

## Auras can be played directly into a field row
- where: src/react/stories/ExoticBoard.stories.tsx:787 (Band)
- scenario: Drag the opening aura from your hand into the empty space beside the cards in Your units. Without a unit's nested drop target under the cursor, the band accepts any source from your hand and seats the aura in the row as a full card. The story's deal rules reserve auras for units when they leave the hand.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: row acceptance checks ownership but ignores aura kind
- confidence: sure

## Attached auras cannot be dragged back to the hand
- where: src/react/stories/ExoticBoard.stories.tsx:649 (AuraSlot)
- scenario: Attach an aura to a unit, then drag the visible aura tab back toward your hand. The idle tab is a plain button inside the unit's reorder wrapper, so the gesture picks up the whole unit and leaves the aura attached. The tab should drag the aura itself. The hand policy at line 851 also needs to accept a source whose immediate parent is an owned unit.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: idle tabs lack an aura drag source and the hand requires direct band membership
- confidence: sure

## The opening deal deletes cards it skips
- where: src/react/stories/ExoticBoard.stories.tsx:186 (deal)
- scenario: During the fixed opening deal, the opponent's land row passes over nonlands and the opening hand selects individual kinds by scanning ahead. Skipped cards are left undealt but the library starts after the furthest index visited. Drawing to exhaustion never yields those skipped cards, even though the story says undealt cards remain in the deck.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: one cursor conflates scanned and dealt cards
- confidence: sure

## Touch swipes across cards drag them instead of scrolling the full hand
- where: src/react/stories/ExoticBoard.stories.tsx:343 (makeStore)
- scenario: Draw until the hand has horizontal overflow, then swipe horizontally starting on a card. The hand inherits reorder true with default touch handling, which applies touch-action none to each card wrapper. The ordinary swipe becomes a drag over the hand instead of revealing the offscreen cards.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: line
- cause: the scrolling hand uses immediate touch dragging
- confidence: sure

## The lightbox leaves keyboard input on the board behind it
- where: src/react/stories/ExoticBoard.stories.tsx:1017 (Lightbox)
- scenario: Focus an untapped land, open the lightbox by right-clicking the already focused card, and press Space. The modal only installs an Escape listener, and the board remains interactive for keyboard input, so Space can turn the obscured land and credit mana. The dialog should take focus and keep Tab and activation inside until it closes.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: aria-modal declaration without modal focus management
- confidence: sure

## Enlarged units lose the clearance reserved for their power badge
- where: src/react/stories/ExoticBoard.stories.tsx:1035 (Lightbox)
- scenario: Right-click a unit with rules text extending into the bottom of its rules panel. The enlarged card prints the same absolutely positioned power badge but omits data-kind, which is required by the CSS rule that reserves space below a unit's text. The badge can cover rule text in the view meant for reading it.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: line
- cause: lightbox omits the card kind used by the printed face's CSS
- confidence: likely

## A scrolled hand can accept cards dropped onto the pile rail
- where: src/react/stories/ExoticBoard.stories.tsx:845 (YourHand)
- scenario: Draw until the hand overflows horizontally and leave it scrolled to the left. Drop an owned field card over the part of the rail alongside the hand dock. The scroller clips the hand content visually, but the hand Container registers its expanded bounding rect, extending across the gap and into the rail. Its deeper target wins and takes the card into the hand. The rail should refuse the drop outside the visible hand.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: drop target bounds include clipped scroll content
- confidence: sure

## Opponent units highlight as aura targets even though they reject the drop
- where: src/react/stories/ExoticBoard.stories.tsx:639 (AuraSlot)
- scenario: Pick up the opening aura and move toward an opponent unit. Both sides' units get the same gold live-target outline, but unitAccepts rejects the opponent's unit. An opponent unit should have no acceptance outline.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx, src/react/stories/exotic-board.css
- size: function
- cause: live-target highlight depends only on the dragged card kind
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 14 findings, files read: 3 -->
