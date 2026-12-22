## A second run in the same set can inherit the first run’s printing and dealt kind
- where: src/react/stories/board-cards/pool.ts:171 (cardPool)
- scenario: Add a live run through the same THEMES.push pattern used in board-cards.test.ts, with a 1% share, the existing mature-audiences expansion, and the Dad Jokes names in reverse order. With a large pool both runs draw names such as “Hi Hungry, I'm Dad”, which is in the original run’s unit bucket and the new run’s spell bucket. Whichever kind was printed first wins for both draws, so a slot can change kind and take the other run’s text and type. Each dealt slot should retain its kind and use an eligible printing, or conflicting run definitions should be rejected before dealing.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: function
- cause: name partitioning is per run, but themed printing reuse is per set and name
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
