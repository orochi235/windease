## A land can print two conflicting mana yields
- where: src/react/stories/board-cards/generators.ts:152 (textFor)
- scenario: Generate a land that draws “Yields two if it rained in the previous turn.” Its rules box says both “Turn for one” and that it can yield two. Turning it in the player's land band always credits one mana and the board tracks no rain condition. The printed yield should agree with the land's supported action.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/words.ts
- size: line
- cause: land rules reuse unrestricted farm lines
- confidence: sure

## The Combo Number Two globe has an open seam between its red and white bands
- where: src/react/stories/board-cards/expansions.ts:69 (EXPANSIONS)
- scenario: Inspect a Combo Number Two card's expansion mark in the lightbox. On the right side of the globe, the red path ends above where the white path begins because their cubic segments have different control points. The card background shows through a sliver of the globe where the two bands should meet.
- evidence: read
- severity: low
- size: line
- cause: mismatched SVG control points on a shared edge
- confidence: sure

## Expansion declarations can supply lettering that the story silently drops
- where: src/react/stories/board-cards/expansions.ts:12 (Expansion)
- scenario: Add a set symbol to EXPANSIONS with a glyph and lettering in the same shape used by Mature Audiences, leaving marks absent. This typechecks, but SetSymbol takes the glyph branch and never reads the lettering. The declaration should require the SVG variant when lettering is supplied.
- evidence: read
- severity: low
- size: design
- cause: glyph and SVG fields are independently optional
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
