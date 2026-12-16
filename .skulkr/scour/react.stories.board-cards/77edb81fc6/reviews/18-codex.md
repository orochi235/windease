## Dad Jokes spells can print a delayed self-return
- where: src/react/stories/board-cards/themes/people.ts:94 (DAD_JOKES)
- scenario: When cardPool generates a Dad Jokes spell, “Exile this. Return it at the next family gathering.” remains eligible because it is a bare string. The spell can advertise a future return of itself instead of receiving a line that resolves when played.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: delayed self-return stored as unrestricted text
- confidence: sure

## Marginalia spells can print a recurring self-trigger
- where: src/react/stories/board-cards/themes/things.ts:78 (MARGINALIA)
- scenario: When cardPool generates a Marginalia spell, “Whenever this is revised, make a copy and lose the original.” can be selected as its rule. The line needs the card to keep listening for revisions after it resolves. Tagging it as permanent-only would leave the spell eligible for the run's one-shot lines.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: recurring trigger stored as unrestricted text
- confidence: sure

## Divorce spells can print a lasting restriction on viewing an exiled card
- where: src/react/stories/board-cards/themes/people.ts:133 (DIVORCE)
- scenario: When cardPool selects “Exile the record collection. Neither player may look at it.” for a Divorce spell, the second sentence leaves a restriction in force after the one-shot effect resolves. The bare string passes rulesFor's spell filter. A spell version can keep the exile instruction and remove the lasting restriction.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: lasting visibility restriction stored as unrestricted text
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

<!-- done: 3 findings, files read: 9 -->
