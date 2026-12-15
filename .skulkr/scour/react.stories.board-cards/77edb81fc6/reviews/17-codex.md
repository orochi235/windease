## Repeated land and Core printings can disagree about the card they represent
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: Draw two copies of the same land name from the same set. Each copy keeps its own randomly assigned mana type, so the same named printing can have two frames and add different mana when turned. A repeated Core nonland name can likewise keep different costs, kinds, or type lines. The changelog promises that a name and set identify a consistent printing across copies.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards.test.ts
- size: function
- cause: printing lookup and insertion guarded by theme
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
