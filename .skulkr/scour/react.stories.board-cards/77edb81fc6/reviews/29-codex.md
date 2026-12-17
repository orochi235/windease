## Repeated names silently replace a card's drafted kind
- where: src/react/stories/board-cards/pool.ts:105 (cardPool)
- scenario: The 1,200-card deal used by the board-card tests allocates 156 slots to Dad Jokes, which has only 18 names. Once all names belong to other kinds, a slot drafted as an aura falls back to the entire name bank. Picking an existing unit name returns a copy of the unit, so the slot no longer supplies an aura. Core cards skip the compatibility check entirely. For example, a unit and artifact can both generate Belgian Stepladder, and whichever is generated second takes the other's kind. Preserve the drafted kind when selecting or reusing a printing so the stated kind weights also govern the finished pool.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: incompatible fallback into a name-keyed printing map
- confidence: sure

## Attached auras can print instructions to untap themselves
- where: src/react/stories/board-cards/themes/people.ts:98 (DAD_JOKES), src/react/stories/board-cards/themes/things.ts:142 (COOKOUT)
- scenario: When the pool drafts an aura from Dad Jokes or Cookout, the permanent-rule filter lets it print “Untap this whenever anyone says they are done” or “Sacrifice a beer: untap this.” Playing the aura turns it into an attached tab whose click opens inspection. Its attached layout also strips the card's turn hint. The rules already exclude Tap instructions from auras and should use the same eligibility for these self-untap instructions.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts, src/react/stories/board-cards/themes/things.ts
- size: line
- cause: untap instructions use the broader permanent requirement
- confidence: sure

## Household hazard spells can print a lasting prohibition on combining cards
- where: src/react/stories/board-cards/themes/things.ts:196 (UNDER_THE_SINK)
- scenario: The generator can draft a Special Hazard spell and select “Do not combine this with another solvent. A player who does loses the game.” This rule refers to the card itself and penalizes a later action involving it. Its string entry passes the spell filter as unrestricted flavor, despite the spell bank's one-shot contract and the changelog's restriction on ongoing effects on themed spells.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: ongoing restriction entered as unrestricted text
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

<!-- done: 3 findings, files read: 9 -->
