## Lands can print two conflicting mana yields on the same card
- where: src/react/stories/board-cards/generators.ts:152 (textFor)
- scenario: When a land rolls the farming line “Yields two if it rained in the previous turn,” its face reads “Turn for one. Yields two if it rained in the previous turn.” The board credits exactly one mana every time an eligible land turns and keeps no rain state. The land text should consistently describe the one-mana action.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: function
- cause: land instructions share a bank with independent gameplay text
- confidence: sure

## Long themed type lines exceed the card's single-line type row
- where: src/react/stories/board-cards/pool.ts:98 (cardPool)
- scenario: A Provisions enchantment can print “Enchantment — Provision — Legendary.” At the story's card proportions, the full string wraps beside the fixed-width set mark. The type row is only 7.5% of card height and vertically centers text whose single-line height is already 8.4% before padding. Wrapped text spills into the neighboring art and rules rows instead of displaying the full type legibly.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: design
- cause: generated compound type labels are wider than the fixed type row allows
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

<!-- done: 2 findings, files read: 9 -->
