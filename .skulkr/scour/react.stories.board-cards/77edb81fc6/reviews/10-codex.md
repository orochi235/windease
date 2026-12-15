## The same named card in a theme can have incompatible printed identities
- where: src/react/stories/board-cards/pool.ts:95 (cardPool)
- scenario: The default pool deals 42 Dad Jokes slots from 18 names. A name is picked with replacement, independently of kind, cost, subtype, and rules text, so repeated names in Mature Audiences can denote different cards with no version marker. A player who draws another copy of a name they recognize cannot tell from its name and set whether it plays the same way.
- evidence: read
- severity: low
- fix:
- size: design
- cause: card identity and properties generated independently per copy
- confidence: likely

## Sorting the exported mana list changes the pool for an unchanged seed
- where: src/react/stories/board-cards/pool.ts:94 (cardPool)
- scenario: A story consumer calls `MANA_TYPES.sort()` to list mana alphabetically. Calling `cardPool()` again uses the reordered array at the same seeded indices, so it assigns different mana and therefore different frames and glyphs to cards with the same IDs, count, and seed.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/card.ts
- size: line
- cause: seeded generation indexes a publicly mutable array
- confidence: sure

## A Core Aura is printed under the name of a different playable kind
- where: src/react/stories/board-cards/generators.ts:147 (typeLineFor)
- scenario: A player inspecting a Core aura sees “Enchantment — Aura”, while a themed aura starts with “Aura”. In the duel board, an enchantment can be dropped into the field and an aura must target a unit regardless of its set. The first label identifies the card as two kinds with different drop rules, while both print paths should identify Aura as the playable kind.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separate kind labels for themed and Core print paths
- confidence: sure

## A card can advertise its printed kind and behave as a land at the same time
- where: src/react/stories/board-cards/card.ts:43 (PoolCard)
- scenario: A story author copies a generated land to make a fixed unit for the opening deal, changes its kind, type line, cost and power, and leaves the copied land flag in place. This typechecks. The board installs the unit's aura container using kind, but prints it as a land and checks land for mana credit when turning it in a land band. The card shape should prevent its two kind indicators from disagreeing.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: design
- cause: redundant kind and land fields are independently typed
- confidence: sure

## Expansion declarations can silently discard a symbol or its lettering
- where: src/react/stories/board-cards/expansions.ts:12 (Expansion)
- scenario: An author starts with Core's glyph and adds an SVG backing through marks, expecting to keep the glyph, or supplies only letters for a text-only set mark. Both declarations typecheck. SetSymbol picks the SVG branch whenever marks is present and ignores glyph, while it ignores letters when marks is absent. The declaration should express which forms the renderer actually supports.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent optional fields represent mutually exclusive symbol formats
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
