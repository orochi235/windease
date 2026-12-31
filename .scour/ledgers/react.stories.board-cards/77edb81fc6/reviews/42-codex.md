## A Joint Filing rule asks players to return half of a single card
- where: src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)
- scenario: Generate a Joint Filing permanent with “At end of turn, return half of this to its owner.” The board represents that permanent as one card, so the printed instruction does not identify a movable object or say what happens to the other half. A return effect should specify an object the player can actually return.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: return effect targets a fraction of an indivisible card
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
