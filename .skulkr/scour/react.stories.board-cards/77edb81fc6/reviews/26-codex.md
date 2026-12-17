## Exhausted themed names silently change drafted card kinds
- where: src/react/stories/board-cards/pool.ts:105 (cardPool)
- scenario: The existing tests generate pools of 1,200 cards, including 156 Dad Jokes slots for 18 names. If the nonspell rolls claim all 18 names before the first spell roll, the spell has no compatible name, so the fallback makes it a copy of a nonspell. The same happens for every later Dad Jokes spell roll. The Core path can also replace a rolled kind on a name collision because it has no compatibility check even when other names are available. The kind selected for the slot should survive printing.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: fallback to names already assigned to incompatible kinds
- confidence: likely

## Themed spells can print instructions that require a card in play
- where: src/react/stories/board-cards/themes/things.ts:166 (DEPARTURES)
- scenario: When a Departures spell draws “Return this to its owner,” the one-shot rule refers to returning the spell itself as if it were in play. The same bank lets a spell exile itself, Marginalia can tell a spell to return itself to its author, and Under the Sink can give a spell an ongoing lose-the-game restriction for combining it with another solvent. These lines are eligible for spells because they are bare strings. A themed spell should use one-shot copy that can resolve without the card in play.
- evidence: read
- severity: low
- fix:
- size: line
- cause: self-referential and ongoing rules left untagged
- confidence: sure

## Attached Cookout auras can print instructions to turn or untap themselves
- where: src/react/stories/board-cards/themes/things.ts:136 (COOKOUT)
- scenario: A Cookout aura can print “Attach to a unit you control” followed by “Only its controller may turn it” or “Sacrifice a beer: untap this.” Once attached, the story renders the aura as a tab without a turn control. These lines should be eligible only on kinds that can turn in play, like the same bank’s explicit Tap line.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: turn-dependent rules tagged as any permanent
- confidence: sure

## Hole mana is described as a payment requirement the story never checks
- where: src/react/stories/board-cards/card.ts:62 (MANA.hole)
- scenario: A player with enough mana of other types and zero Hole mana can play an affordable Hole unit. The card faces print the Hole glyph next to the cost and the mana definition says the card is paid with Hole, but the story checks only total mana and spends from the available types. The payment description should match the cost the story actually enforces.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mana legend describes a typed cost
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
