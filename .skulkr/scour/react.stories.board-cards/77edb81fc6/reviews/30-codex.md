## A second theme in the same expansion can overwrite a slot's dealt kind
- where: src/react/stories/board-cards/pool.ts:171 (cardPool)
- scenario: Follow the live-theme registration pattern in board-cards.test.ts and add a 1% run to Mature Audiences using DAD_JOKES.names in reverse order. Both runs fit the pool. The first name in the original list is assigned to units there and to spells in the reversed list. When both runs draw that name, the later slot receives the earlier printing's kind, type and text. The deal should preserve the slot's kind and keep conflicting printings from sharing a name in the same expansion.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/index.ts
- size: design
- cause: names are partitioned by kind per theme but reused by expansion and name
- confidence: sure

## A Dad Jokes spell can print a rule about its ongoing controller
- where: src/react/stories/board-cards/themes/people.ts:89 (DAD_JOKES)
- scenario: Deal a Dad Jokes spell and select “You may tell this again. Its controller alone finds it funny.” The bare string passes rulesFor, so a one-shot can print a line that describes playing the same card again and refers to its ongoing controller. The theme should reserve this line for a permanent, as it does for its other recurring controller rules.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: missing permanent rule tag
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

<!-- done: 2 findings, files read: 9 -->
