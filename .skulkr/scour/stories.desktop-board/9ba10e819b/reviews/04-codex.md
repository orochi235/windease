## The split instructions send corner drops to the wrong gesture
- where: src/react/stories/DropOnEdge.stories.tsx:163 (SplitOnDrop)
- scenario: Drag Alpha near the top-left corner of Bravo, about 10% in from both edges. The story says dropping on Bravo's top edge makes a column, but the corner inserts Alpha before Bravo. The same ambiguity applies to left and right split edges within a column.
- evidence: read
- severity: low
- fix: src/react/stories/DropOnEdge.stories.tsx
- size: line
- cause: The instructions omit that main-axis insertion takes precedence in corners.
- confidence: sure

## Untapping a land can remove mana from a different land
- where: src/react/stories/ExoticBoard.stories.tsx:973 (useGameState.spend)
- scenario: Tap a land and spend its mana to play a card. Tap another land of the same type, then untap the first land or drag it out of Your lands. The pool drops from one to zero even though the newly tapped land's mana was never spent.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: Spending reduces the type total without consuming the corresponding source credit, so debitLand later counts the same credit twice.
- confidence: sure

## Activating an attached aura's button does nothing
- where: src/react/stories/ExoticBoard.stories.tsx:706 (AuraTab)
- scenario: Attach an aura, tab to its named button, and press Enter or Space to inspect it. The button emits a click but the card details never open because it handles only the context-menu event.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: line
- cause: The aura button binds zoom to the context menu only.
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 3 findings, files read: 3 -->
