## Land cards can print two different mana yields on the same face
- where: src/react/stories/board-cards/generators.ts:152 (textFor)
- scenario: A land draws "Yields two if it rained in the previous turn." from the farm bank → the face says both "Turn for one" and that it can yield two, but the board credits exactly one mana for an eligible land and has no rain state. The printed land instruction should agree with the interaction.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: line
- cause: land rules combined with an unrestricted farm text bank
- confidence: sure

## Generic units can be printed as artifacts without a unit label
- where: src/react/stories/board-cards/generators.ts:137 (typeLineFor)
- scenario: A generic unit draws "Artifact Sentinel" from TYPES → the printed type identifies it as an artifact, while the board treats it as a unit that can host auras. Themed units identify themselves as "Unit — …" and actual artifacts identify themselves as "Artifact"; the generic face should also identify its playable kind.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generic unit type line omits the card kind
- confidence: sure

## The exit pictogram's white head extends outside its green sign
- where: src/react/stories/board-cards/expansions.ts:54 (EXPANSIONS)
- scenario: Render the This Way Out set mark on a card → the head's two arcs form a circle centered at y=22 with radius 8, so the head extends to y=14 while the green sign starts at y=18. Its white top is drawn directly over the card face, where it loses contrast. The white figure should be contained in the green sign.
- evidence: read
- severity: low
- fix:
- size: line
- cause: head path extends above the background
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
