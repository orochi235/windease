## Expansion definitions can silently discard part or all of a symbol
- where: src/react/stories/board-cards/expansions.ts:12 (Expansion)
- scenario: An authored expansion with a glyph and letter overlays, or an expansion with letters alone, typechecks. SetSymbol renders the letters only in its marks branch, so the overlays disappear and the letters-only symbol is blank. A definition with both a glyph and marks also typechecks and silently discards the glyph. The type should require one of the renderer's supported representations and require marks when letters are supplied.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: independent optional fields for mutually exclusive render branches
- confidence: sure

## A generated Core unit can be printed as an artifact
- where: src/react/stories/board-cards/words.ts:157 (TYPES)
- scenario: A generic unit that draws “Artifact Sentinel” displays that string as its entire type line. The board still creates a unit with power and toughness and lets it host auras, while generated artifacts display “Artifact” or “Artifact — Fixture” and cannot host auras. A player reading the printed type cannot tell that this card is a unit.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts
- size: line
- cause: a unit subtype contains another playable kind and is printed without its kind
- confidence: sure

## Land text advertises a second mana that turning the card never grants
- where: src/react/stories/board-cards/generators.ts:152 (textFor)
- scenario: A land that draws the farm line “Yields two if it rained in the previous turn” prints it immediately after “Turn for one.” Turning it on your land row always adds exactly one mana. The story has no rain state or two-mana turn path, so the extra sentence misstates an action the demo actually implements.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: line
- cause: the land's live mana instruction is combined with a contradictory farm line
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
