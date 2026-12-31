## The Joint Filing end-of-turn rule asks players to return half of a single card
- where: src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)
- scenario: A Joint Filing unit or artifact is printed with “At end of turn, return half of this to its owner.” At end of turn the permanent is one card and the rule gives no way to identify what to return or what to leave in play. The instruction needs to name a whole card or another quantity that can actually be divided.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: indivisible object in a return instruction
- confidence: sure

## The Dad Jokes hunger condition leaves the card in its default state
- where: src/react/stories/board-cards/themes/people.ts:90 (DAD_JOKES)
- scenario: Play a Dad Jokes unit bearing “If a player says they are hungry, this enters untapped.” A freshly played unit already enters unturned. Saying the phrase and omitting it produce the same entry state, so the printed condition offers no change to the player. An entry condition needs to distinguish the two states.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: conditional effect duplicates the default state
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
