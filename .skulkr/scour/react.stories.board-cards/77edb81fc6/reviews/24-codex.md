## Reusing a printing can undo the kind selected for a themed slot
- where: src/react/stories/board-cards/pool.ts:112 (cardPool)
- scenario: A Dad Jokes slot rolls a spell and picks Nacho Cheese after another Dad Jokes slot has printed Nacho Cheese as a unit → it contributes another unit to the deck and no spell. The same substitution applies to every later copy of a name, so a run's small name bank can displace rare kinds across many slots despite the per-slot kind weights. The deal should sample from printings of the selected kind while preserving each printing's identity.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: printing identity applied after independent kind selection
- confidence: sure

## Themed one-shot spells can print ongoing restrictions
- where: src/react/stories/board-cards/themes/people.ts:93 (DAD_JOKES)
- scenario: A Dad Jokes spell can print “Its controller may not stop at the punchline.” An Under the Sink spell can print “Its controller may not read the label.” Both restrictions have no end point and depend on the card having a controller after it resolves. The one-shot spell should take eligible one-shot text or flavor, and the lasting restrictions should stay on permanents.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: ongoing restrictions stored as unrestricted strings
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
