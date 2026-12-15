## The same name and set can identify different playable Core cards or lands
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: The default pool includes two Keep Dry copies of Silage Clamp, c42 and c50, that show and produce America and Hush respectively. The same lookup bypass also lets a Core unit and a Core artifact that draw the same demonym and household object retain different prices and kinds. A set symbol and name should identify the same playable card across copies, as described in the changelog.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards.test.ts
- size: line
- cause: printing lookup gated on a theme
- confidence: sure

## A farm rules line offers a payment the board cannot accept
- where: src/react/stories/board-cards/words.ts:216 (FARM_LINES)
- scenario: A Core unit or spell can print “You may pay one to lime the back forty instead” alongside a rolled cost above one. With one mana in the pool, the player has no way to make the offered payment. Drag acceptance requires the full rolled cost and the move handler always spends that cost. The farming text still supplies a payment option after the other generated price adjustments were removed.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards.test.ts
- size: line
- cause: shared farm text includes an unsupported payment option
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

<!-- done: 2 findings, files read: 9 -->
