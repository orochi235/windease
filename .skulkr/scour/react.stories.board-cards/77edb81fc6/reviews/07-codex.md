## Core auras omit the attachment instruction shown on themed auras
- where: src/react/stories/board-cards/generators.ts:154 (textFor)
- scenario: Draw a Core aura and inspect its card face. Its text starts with an effect such as “Attached unit gets +2/+2,” but omits the instruction to attach it to a unit. Themed auras print that instruction, even though the board requires the same drop onto a unit for either printing.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: line
- cause: attachment instruction is conditional on the theme
- confidence: sure

## The exit sign draws the runner's head outside its green field
- where: src/react/stories/board-cards/expansions.ts:54 (EXPANSIONS)
- scenario: Inspect a This Way Out card. The white head is a circle centered at y=22 with radius 8, so its top extends to y=14 while the green field begins at y=18. The transparent SVG therefore draws part of the white head on the card background instead of keeping the running figure inside the sign.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/expansions.ts
- size: line
- cause: head path crosses the sign's top edge
- confidence: sure

## Some lands print two conflicting mana yields
- where: src/react/stories/board-cards/generators.ts:152 (textFor)
- scenario: When a land draws “Yields two if it rained in the previous turn” from the farm bank, the same rules box also says “Turn for one.” The story tracks no rain and turning the land in your land band always adds exactly one mana, so the extra yield printed on the card can never happen.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: line
- cause: land text draws from a shared bank containing conflicting yield instructions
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

<!-- done: 3 findings, files read: 9 -->
