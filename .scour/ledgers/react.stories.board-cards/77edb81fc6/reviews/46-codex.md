## Cookout cards can be turned by the opposing player despite their printed restriction
- where: src/react/stories/board-cards/themes/things.ts:136 (COOKOUT)
- scenario: The Cookout run can assign “Only its controller may turn it” to a unit, artifact, or enchantment. When that printing is on the far side of the board, clicking it still turns it a quarter. CardFace calls turn for every card and turn does not check ownership. The printed restriction should agree with the turn action the story offers.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: printed ownership restriction disagrees with the story's turn control
- confidence: likely

## Files read

src/react/stories/board-cards/card.ts
src/react/stories/board-cards/expansions.ts
src/react/stories/board-cards/generators.ts
src/react/stories/board-cards/index.ts
src/react/stories/board-cards/pool.ts
src/react/stories/board-cards/themes/index.ts
src/react/stories/board-cards/themes/people.ts
src/react/stories/board-cards/themes/things.ts
src/react/stories/board-cards/words.ts

<!-- done: 1 findings, files read: 9 -->
