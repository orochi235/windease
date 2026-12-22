## Two theme runs in the same set can silently replace each other's cards
- where: src/react/stories/board-cards/pool.ts:171 (cardPool)
- scenario: Add a 1% Mature Audiences run through the THEMES.push path exercised in board-cards.test.ts. Put “Hi Hungry, I'm Dad” last in its five-name list so the new run assigns it to spell while Dad Jokes assigns it to unit. When both runs draw that name, the later slot becomes a copy of the earlier printing, including its kind and rules. The pool should reject overlapping names before dealing or preserve each slot's dealt kind and run.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: function
- cause: themed cards skip the printing compatibility check
- confidence: sure

## A Dad Jokes spell can print an ongoing controller rule
- where: src/react/stories/board-cards/themes/people.ts:89 (DAD_JOKES)
- scenario: A Dad Jokes slot deals a spell and selects “You may tell this again. Its controller alone finds it funny.” The line passes rulesFor as an unrestricted string, even though it describes the card's controller and repeating the card's effect after play. The run should use spell-compatible text on its one-shots.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: controller-dependent line is untagged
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
