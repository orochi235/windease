## The farm damage rule includes targets that have no toughness
- where: src/react/stories/board-cards/words.ts:216 (FARM_LINES)
- scenario: A generic unit rolls the farm line “Deals 1 damage to anything in the top field.” The opening deal explicitly allows artifacts in that field, and artifacts have an empty power/toughness field. The printed instruction includes those artifacts as damage targets, while the generic spell bank correctly limits the same top-field damage instruction to units.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: overbroad target wording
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

<!-- done: 1 findings, files read: 9 -->
