## The exit symbol draws the runner's head outside the sign
- where: src/react/stories/board-cards/expansions.ts:54 (EXPANSIONS, this-way-out)
- scenario: Inspect a card from This Way Out. The white head is a circle centered at y=22 with radius 8, so its top reaches y=14 while the green sign starts at y=18. The top of the head is drawn directly over the card panel instead of inside the green pictogram.
- evidence: read
- severity: low
- fix:
- size: line
- cause: head coordinates extend past the sign background
- confidence: sure

## Core auras omit the play instruction printed on themed auras
- where: src/react/stories/board-cards/generators.ts:154 (textFor)
- scenario: Draw a Core aura and a themed aura. Both must be dropped on a unit, but the themed one explicitly says “Attach to a unit.” The Core one only describes what an already attached unit gets, omitting the board's play instruction for the same action.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: function
- cause: attachment instruction is added only in the themed text branch
- confidence: sure

## A land can print conflicting mana yields
- where: src/react/stories/board-cards/words.ts:217 (FARM_LINES)
- scenario: Draw a land whose farm line is “Yields two if it rained in the previous turn.” Its printed text also says “Turn for one.” The board credits exactly one mana when the land is turned and has no rain or previous-turn state. The variable-yield line presents an exception to the fixed mana instruction that a player cannot use.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts
- size: function
- cause: the land's fixed mana instruction is combined with a conflicting line from a shared bank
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
