## Close confirmation is clipped inside a minimized window

- where: src/react/stories/DesktopControls.stories.tsx:114 (chrome)
- scenario: Select confirm, minimize Notes, then press its Close control. The strategy still emits the close request on the shaded title bar, but the story places Close and Cancel below that bar inside the clipped 28-pixel window. The user has to restore the window before answering the request.
- evidence: read
- severity: medium
- size: function
- cause: confirmation rendered inside clipped window body
- confidence: sure

## Turning off controls can strand an already shaded window

- where: src/react/stories/DesktopControls.stories.tsx:78 (useControlsStore)
- scenario: Minimize Notes, then switch off both Minimize and Zoom in the story controls. The config update removes both ways to restore it while leaving its minimized placement intact. The story only offers Reopen for hidden or unregistered windows, so only changing story args again can recover the window without closing it.
- evidence: read
- severity: low
- size: function
- cause: config changes leave placement dependent on removed controls
- confidence: sure

## A pending confirmation follows a window through a later close and reopen

- where: src/react/stories/DesktopControls.stories.tsx:143 (ControlsDesktop)
- scenario: In confirm mode, ask to close Notes and leave the prompt open. Switch the story's onClose arg to hide or unregister, click the Notes title-bar Close control, and reopen Notes. The old prompt reappears because neither immediate close path cleared confirming for that id.
- evidence: read
- severity: low
- size: line
- cause: stale confirmation id across window lifecycle
- confidence: sure

## The opening deal removes undealt cards from the library

- where: src/react/stories/ExoticBoard.stories.tsx:186 (deal)
- scenario: Start a board and draw until the library is exhausted. While searching for the opening hands, deal advances past cards that did not fit each band's requested kinds and jumps past unused indices in the hand search. Draw begins at that final cursor, so the skipped cards are neither on the board nor in the library, even though the deal is supposed to leave the rest of the pool there.
- evidence: read
- severity: medium
- size: function
- cause: scan cursor doubles as count of dealt cards
- confidence: sure

## An unaffordable card moves out of the hand without paying

- where: src/react/stories/ExoticBoard.stories.tsx:1075 (DuelBoard)
- scenario: At the start of the story with zero mana, drag either opening unit to your field. Band accepts based on ownership alone, the engine commits the move, and spend leaves the pool untouched when the cost exceeds the balance. The card stays in play even though the story's game contract calls for refusing a drop the pool cannot pay for. The aura target also accepts an unpaid aura.
- evidence: read
- severity: medium
- size: design
- cause: affordability checked only after a committed move
- confidence: sure

## Table bands accept card kinds their deal and play rules exclude

- where: src/react/stories/ExoticBoard.stories.tsx:787 (Band)
- scenario: Drag an opening aura into empty space in Your units, or drop an opening unit in Your lands. The row accepts any card from one of your bands. The aura becomes a loose card on the table instead of requiring a unit to attach to, and the land row takes the unit even though its declared deal admits only lands.
- evidence: read
- severity: medium
- size: function
- cause: drop eligibility checks ownership but omits card kind
- confidence: sure

## Dragging an attached aura tab moves its host unit

- where: src/react/stories/ExoticBoard.stories.tsx:647 (AuraSlot)
- scenario: Attach the opening aura to a friendly unit, then press its displayed tab and drag toward the hand. The idle tab has no drag handle or reorder wrapper of its own, so the press bubbles to the unit's reorder wrapper and starts dragging the unit. The aura consequently cannot be picked up on its own, and the hand and band policies would also reject its card parent as a source even if the tab had a handle.
- evidence: read
- severity: medium
- size: design
- cause: attached tabs lose their drag source and friendly ownership path
- confidence: sure

## Rapid clicks credit the same land more than once per turn

- where: src/react/stories/ExoticBoard.stories.tsx:718 (CardFace)
- scenario: Double-click a land in Your lands before the 220 ms animation crosses 45 degrees. Both clicks see an untapped render and request the same 90-degree target, but each immediately adds a mana. The land ends up tapped once with two mana credited. Clicking rapidly during the reverse animation can remove more than one mana in the same way.
- evidence: read
- severity: medium
- size: function
- cause: mana writes use an interpolated angle as the logical tap state
- confidence: sure

## Moving a tapped land keeps mana after it leaves the land band

- where: src/react/stories/ExoticBoard.stories.tsx:720 (CardFace)
- scenario: Tap a land in Your lands, drag it back to your hand, then untap it in the hand. The move carries the angle and the click in the hand never decrements the pool. Return it to Your lands and tap it again to generate another mana while retaining the first.
- evidence: read
- severity: medium
- size: design
- cause: mana is adjusted only by clicks in one band
- confidence: sure

## The modal lightbox leaves keyboard input on the board

- where: src/react/stories/ExoticBoard.stories.tsx:1017 (Lightbox)
- scenario: Focus a card, then open the lightbox with the context menu. The dialog declares aria-modal but does not take focus or make the board inert. Pressing Enter can still activate the focused card behind the overlay, and Tab can traverse background controls while the card preview is open.
- evidence: read
- severity: medium
- size: function
- cause: modal has no focus management or background isolation
- confidence: sure

## The edge-drop instructions reverse inside a created column

- where: src/react/stories/DropOnEdge.stories.tsx:103 (SplitOnDrop)
- scenario: Split Alpha onto Bravo's top edge, then drag Charlie over the top or bottom edge of a pane inside the new column. Both the pane caption and the story instructions still advertise those edges as split targets. The inner Container resolves drops on its vertical axis, so top and bottom insert, while left and right split.
- evidence: read
- severity: low
- size: function
- cause: recursive chrome uses instructions fixed to the root axis
- confidence: sure

## Opponent units light up as aura targets while refusing the drop

- where: src/react/stories/ExoticBoard.stories.tsx:634 (AuraSlot)
- scenario: Begin dragging the opening aura. Opponent units get the same gold live-target border as friendly units because AuraSlot mounts the highlighted target on every unit. Dropping on an opponent unit is refused by unitAccepts despite the identical highlight.
- evidence: read
- severity: low
- size: line
- cause: target highlight follows dragged kind without checking host eligibility
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 12 findings, files read: 3 -->
