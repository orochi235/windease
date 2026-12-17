## Exhausting compatible themed names silently changes the dealt kind
- where: src/react/stories/board-cards/pool.ts:105 (cardPool)
- scenario: A large deal such as the 1,200-card Dad Jokes fixture can assign every name before a rare kind gets a printing. On a subsequent roll of that kind, the empty compatible list falls back to all names, and the first-printing lookup replaces the slot with a different kind. Even when all five kinds have appeared, any kind with no assigned name loses every later roll. Name assignment should preserve the dealt kind while keeping copies of a printing consistent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incompatible fallback reuses the first printing
- confidence: sure

## Shared Core name grammars let a printing replace a different card kind
- where: src/react/stories/board-cards/pool.ts:117 (cardPool)
- scenario: The generic unit and spell grammars both produce names such as Cornish Wyrm. If a Core unit gets that name first and a later Core spell rolls it, the spell is returned as a unit with the earlier power, cost, and rules. Core should assign a compatible name while preserving the rolled kind and the identity of the existing printing.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: function
- cause: shared name bank without a kind compatibility check
- confidence: sure

## Themed auras can print instructions to turn or untap themselves
- where: src/react/stories/board-cards/themes/people.ts:98 (DAD_JOKES)
- scenario: A Dad Jokes aura can print “Untap this whenever anyone says they are done.” A Cookout aura can likewise print “Only its controller may turn it” or “Sacrifice a beer: untap this.” These lines pass the permanent filter, but a played aura is an attached tab and has no turn control. The lines should require a tappable card.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: turning instructions tagged as permanent rules
- confidence: sure

## Marginalia spells can print a persistent controller line
- where: src/react/stories/board-cards/themes/things.ts:81 (MARGINALIA)
- scenario: When a Marginalia spell draws “Its controller has read the thread. Its controller has not read the thread,” the raw string bypasses the permanent filter. The pool test explicitly excludes lines beginning “Its controller” from spells. The line should be eligible only for permanents.
- evidence: read
- severity: low
- fix:
- size: line
- cause: untagged controller line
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
