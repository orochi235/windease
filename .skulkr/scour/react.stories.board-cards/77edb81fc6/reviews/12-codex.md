## Same-set land copies produce different mana
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: The default pool contains two Keep Dry copies of Silage Clamp, c42 and c50. Their printed mana types and flavor lines differ. Turning the first in the player's land band credits America, while turning the second credits Hush. Copies identified by the same set and title should keep the same mana production. The first-printing lookup only applies to themed nonlands.
- evidence: read
- severity: low
- size: function
- cause: first-printing reuse excludes lands
- confidence: sure

## Core one-shot spells can print unit-only instructions
- where: src/react/stories/board-cards/generators.ts:161 (textFor)
- scenario: The default pool's Galician Bulwark is an Instant whose entire text says it cannot block while the silage is being cut. That describes a restriction on a standing unit and gives the one-shot no effect to resolve when played.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: function
- cause: spells and units share the same rules pool
- confidence: sure

## Themed one-shot spells can print ongoing permanent effects
- where: src/react/stories/board-cards/pool.ts:101 (cardPool)
- scenario: The default pool's A Reason To Go is generated as a spell but its only text begins “While this is on the table.” The generator describes spells as one-shots, so the condition assumes a lifetime the spell does not have. The same unrestricted theme line pool serves both one-shots and permanents.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/index.ts, src/react/stories/board-cards/themes/things.ts
- size: design
- cause: theme rules are selected independently of card kind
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
