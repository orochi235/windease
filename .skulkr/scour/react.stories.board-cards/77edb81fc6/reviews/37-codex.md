## A second themed run can silently change a dealt card’s kind
- where: src/react/stories/board-cards/pool.ts:171 (cardPool)
- scenario: The board-card tests demonstrate adding a live run with THEMES.push. Add a 1% run in the Dad Jokes expansion using the same names in reverse order, then deal a large pool. namesByKind assigns shared names to different kinds in the two runs. When both runs draw a shared name for different kinds, the later card takes the first printing’s kind, cost, power and rules. The deal should preserve the kind it rolled or reject the conflicting run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: themed printing reuse skips the kind compatibility check
- confidence: sure

## The Joint Filing pile-splitting spell gives the opponent a choice with no outcome
- where: src/react/stories/board-cards/themes/people.ts:127 (DIVORCE)
- scenario: Draw a Joint Filing spell that prints “Divide your permanents into two piles. Your opponent chooses one.” After the opponent picks a pile, the text gives no instruction for either pile. The board leaves rules resolution to players, so the card needs to say what happens after the choice.
- evidence: read
- severity: low
- fix:
- size: line
- cause: spell text omits the result of its choice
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
