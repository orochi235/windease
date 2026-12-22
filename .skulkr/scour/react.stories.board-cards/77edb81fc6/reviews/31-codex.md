## The Combo Number Two symbol draws its blue half over the red half
- where: src/react/stories/board-cards/expansions.ts:77 (EXPANSIONS)
- scenario: A Combo Number Two card renders the three globe paths in order. The blue path runs from the right edge back to the left with sweep 0, retracing the red path's upper semicircle in reverse. The blue fill covers the upper globe and the stripe, leaving the lower globe empty. The blue arc should close along the lower semicircle.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: reversed SVG arc sweep flag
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

<!-- done: 1 findings, files read: 9 -->
