## Copies of the same printing can have different artwork colors
- where: src/react/stories/board-cards/pool.ts:112 (cardPool)
- scenario: When the pool deals a second copy with the same set and name, it takes the first copy's printed fields but keeps the second roll for hue. The regular and enlarged card faces both use that value for the art colors, so even two nonfoil copies of the same printing can show different landscapes in color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: per-copy hue overrides the printing's art color
- confidence: sure

## Dad Jokes spells can print an ongoing controller restriction
- where: src/react/stories/board-cards/themes/people.ts:93 (DAD_JOKES)
- scenario: When the pool deals a Dad Jokes spell, “Its controller may not stop at the punchline” is eligible because it is a raw string. The same bank can give the spell a delayed return at the next family gathering. The changelog promises themed spells without ongoing effects, so these lines need either a permanent requirement or self-contained spell wording.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ongoing rule missing its permanent requirement
- confidence: sure

## Marginalia spells can print a standing revision trigger
- where: src/react/stories/board-cards/themes/things.ts:78 (MARGINALIA)
- scenario: A Marginalia spell can say “Whenever this is revised, make a copy and lose the original.” The text waits for repeated future events on the card. The changelog promises themed spells without ongoing effects, so the line needs a permanent requirement or a one-shot instruction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeatable trigger entered as an unrestricted rule line
- confidence: sure

## Repeated themed names override the selected card kinds
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: The story calls cardPool() for 320 cards, which gives Dad Jokes about 42 slots and only 18 possible names. Once a name has appeared, a later draw of that name can roll an aura or spell and then silently emit a copy of an earlier unit or artifact. The kind weights therefore apply to candidates, and once the run's names have appeared a kind missing from those first printings has no way to appear in that run, even in the 1,200-card pools used by the tests.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: printing reuse overrides the kind after the draw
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

<!-- done: 4 findings, files read: 9 -->
