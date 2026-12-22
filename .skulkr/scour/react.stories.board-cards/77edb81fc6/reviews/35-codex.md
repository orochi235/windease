## Dad Jokes one-shot spells can print an ongoing controller rule
- where: src/react/stories/board-cards/themes/people.ts:89 (DAD_JOKES)
- scenario: When a Dad Jokes spell draws “You may tell this again. Its controller alone finds it funny,” the repeat instruction and controller reference describe a card that stays in play. The bare string passes rulesFor for a one-shot spell, which resolves immediately. The repeat line should use the same permanent restriction as the other ongoing controller line in the bank.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: missing permanent rule tag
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
