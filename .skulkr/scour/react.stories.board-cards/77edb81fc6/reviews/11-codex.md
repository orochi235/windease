## Nonland rolls give spells the entire twelve-miss fallback probability
- where: src/react/stories/board-cards/generators.ts:92 (kindOfNonLand)
- scenario: Card generation uses this selector for every nonland slot. A sequence of twelve land rolls produces a spell regardless of the remaining weights. Renormalizing the nonland weights should assign spells 6/68 of the nonland draws and leave no outcome tied to how many land rolls preceded it.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts
- size: function
- cause: capped rejection sampling with a fixed spell fallback
- confidence: sure

## Themed and Core auras print different primary card types
- where: src/react/stories/board-cards/generators.ts:147 (typeLineFor)
- scenario: Open a themed aura and a Core aura in the duel board. Both attach to units and have the same `kind`, but one prints `Aura — …` and the other prints `Enchantment — Aura`. A shared primary type label would let the player identify the same drop behavior on both faces.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts
- size: line
- cause: separate primary type labels for the same kind
- confidence: sure

## Themed cards advertise cost adjustments the board never applies
- where: src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)
- scenario: The default pool's The House, Briefly (`c5`) shows a cost of three and says it costs two more for each year of control. The Dating, Dad Jokes, Damp and Departures banks also print cost discounts. The board checks and spends the fixed number in `meta.cost` in every case, even when the stated discount condition applies, such as playing a Departures card after eleven. The printed rules should describe the cost the demo actually charges.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: generated rules claim adjustments to a fixed cost
- confidence: sure

## A Core aura advertises mana production for a unit that cannot produce mana
- where: src/react/stories/board-cards/words.ts:270 (AURA_LINES)
- scenario: Draw a Core aura that says `Attached unit taps for one of any type, badly.`, attach it and turn the host. The unit turns but the mana total never changes because the turn handler credits only lands in the player's land row. The clear-morning enchantment in the same file similarly advertises an extra land credit while the handler always adds one. The rules face should match what turning the card does in the demo.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: line
- cause: rules copy promises mana changes outside the turn handler
- confidence: sure

## Expansion entries can silently discard a declared glyph or its lettering
- where: src/react/stories/board-cards/expansions.ts:12 (Expansion)
- scenario: A set author adds a glyph and lettering in the same typed `EXPANSIONS` entry, expecting the lettering to decorate the symbol. `SetSymbol` reads lettering only when `marks` is present. Adding `marks` instead makes the renderer ignore the glyph. The shape should accept a glyph or accept path artwork with optional lettering, so an entry cannot declare silently ignored artwork.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/expansions.ts
- size: design
- cause: mutually exclusive symbol formats expressed as independent optional fields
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

<!-- done: 5 findings, files read: 9 -->
