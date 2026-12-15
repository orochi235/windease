## The This Way Out symbol draws the runner's head outside the green sign
- where: src/react/stories/board-cards/expansions.ts:54 (EXPANSIONS)
- scenario: Inspect a card from This Way Out in the lightbox. The two radius-8 arcs center the white head at (42, 22), so it reaches y=14 while the green sign begins at y=18. The top of the head is drawn on the card background instead of inside the sign.
- evidence: read
- severity: low
- size: line
- cause: head radius and center exceed the sign bounds
- confidence: sure

## Lands can print combat abilities even though they cannot enter a combat band
- where: src/react/stories/board-cards/generators.ts:152 (textFor)
- scenario: A land rolls the farm line "Blocks only on the near side of the ditch." Its face says it can block under a condition, but the board classifies it as a land and will only let it play into a land band. Generate land-specific copy that does not imply the card can play as a unit.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: function
- cause: lands reuse a line bank containing unit abilities
- confidence: sure

## PoolCard lets the deal and the card face disagree about whether a card is a land
- where: src/react/stories/board-cards/card.ts:49 (PoolCard)
- scenario: A story author supplies a hand-authored fixture explicitly typed PoolCard with kind 'unit' and land true. The deal and attachment setup classify the fixture as a unit, while the printed art and turn-for-mana logic read it as a land. Both consumers should receive the same classification.
- evidence: read
- severity: low
- size: design
- cause: two independent fields represent the same classification
- confidence: sure

## Expansion accepts symbol fields that the renderer silently ignores
- where: src/react/stories/board-cards/expansions.ts:12 (Expansion)
- scenario: A set author adds letters to a glyph-based expansion, for example to annotate the Core diamond. The declaration type accepts it, but SetSymbol renders letters only inside its marks branch and displays the bare diamond. The type should require a representation that can render the supplied lettering.
- evidence: read
- severity: low
- size: design
- cause: glyph and SVG fields are independently optional
- confidence: sure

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

<!-- done: 4 findings, files read: 9 -->
