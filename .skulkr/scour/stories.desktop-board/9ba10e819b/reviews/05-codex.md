## The split instructions send corner drops to the wrong gesture
- where: src/react/stories/DropOnEdge.stories.tsx:102 (SplitOnDrop)
- scenario: Follow the instruction to drop Alpha on Bravo's top edge and release 8% from the top and 8% from the left. The story inserts Alpha beside Bravo because the main-axis edge wins at corners. The instruction should direct the user to the middle of the top or bottom edge for a split. The same ambiguity applies to nested columns.
- evidence: read
- severity: low
- fix:
- size: line
- cause: instructions omit main-axis precedence at corners
- confidence: sure

## Spending mana leaves stale land credits that can debit a different land
- where: src/react/stories/ExoticBoard.stories.tsx:929 (useGameState)
- scenario: Tap a land, spend its mana, and then tap a second land of the same mana type. Untap the first land or move it back to your hand. The first land still has an entry in credited, so debitLand removes the second land's unspent mana. Removing a land should remove only its own unspent contribution.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: spending updates type totals without consuming individual land credits
- confidence: sure

## The opponent's hand is fitted from the full-size field viewport
- where: src/react/stories/ExoticBoard.stories.tsx:803 (Band)
- scenario: Open the board with its seven opponent backs. Their row reserves a 78px logical height for 62px cards, but Band fits a 166px-tall field viewport into that row. When height limits the fit, the backs and their spacing are scaled by 78/166 again relative to fitting the opponent hand's own logical viewport into that same rect.
- evidence: read
- severity: low
- fix:
- size: line
- cause: field viewport height reused for the shorter opponent hand
- confidence: sure

## The focused aura tab has no keyboard activation
- where: src/react/stories/ExoticBoard.stories.tsx:712 (AuraTab)
- scenario: Tab to an attached aura's button and press Enter or Space. The native button dispatches a click, but its only action is bound to contextmenu. The button should open the aura's details on activation, as it does on a right-click.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the button has a context-menu handler and no activation handler
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 3 -->

