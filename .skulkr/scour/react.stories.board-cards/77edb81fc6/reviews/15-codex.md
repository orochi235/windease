## The blue path paints over the red half of the Combo Number Two symbol
- where: src/react/stories/board-cards/expansions.ts:74 (EXPANSIONS)
- scenario: Open a Combo Number Two card → the mark's blue arc runs from right to left with sweep 0, tracing the same upper semicircle as the red path's left-to-right arc with sweep 1. The blue fill is painted last over the red and white, and the intended blue lower semicircle is missing.
- evidence: read
- severity: low
- size: line
- cause: reversed SVG arc sweep
- confidence: sure

## Copies of a named land in the same set can produce different mana
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: Generate the 1,200-card pool used by the board card tests. There are 372 lands and only 300 possible set/name pairs, so some pairs repeat. Each copy rolls mana independently, letting two copies with the same printed name and set symbol carry different mana glyphs and credit different mana types when turned. The first-printing lookup already used for themed copies is bypassed for lands.
- evidence: read
- severity: low
- size: function
- cause: first-printing reuse excludes lands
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

<!-- done: 2 findings, files read: 9 -->
