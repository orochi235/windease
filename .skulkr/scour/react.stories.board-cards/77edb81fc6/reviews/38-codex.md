## The Divorce spell gives no outcome for the pile the opponent chooses
- where: src/react/stories/board-cards/themes/people.ts:127 (DIVORCE)
- scenario: Inspect a Joint Filing spell printed with “Divide your permanents into two piles. Your opponent chooses one.” The text stops after the choice, leaving the player without instructions for resolving the printed effect. The spell should specify what happens to the chosen pile and to the other pile.
- evidence: read
- severity: low
- size: line
- cause: Missing resolution after the choice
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
