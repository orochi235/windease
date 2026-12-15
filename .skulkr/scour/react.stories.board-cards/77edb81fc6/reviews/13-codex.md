## Long themed type lines lose their subtype even in the enlarged card view
- where: src/react/stories/board-cards/pool.ts:100 (cardPool)
- scenario: A Provisions enchantment rolls the existing subtype “Provision — Legendary” and prints “Enchantment — Provision — Legendary”. The board reserves room for the set mark and ellipsizes the single-line label. Opening the card in the lightbox uses the same label and scales the text with card height, so the player still cannot read the full subtype.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx, src/react/stories/board-cards/card-type.css
- size: function
- cause: the enlarged card uses the same width-constrained type label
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
