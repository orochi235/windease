## Sorting the exported mana list changes the seeded card pool
- where: src/react/stories/board-cards/pool.ts:94 (cardPool)
- scenario: Capture cardPool(30), sort the exported MANA_TYPES in place to render a mana legend alphabetically, then call cardPool(30) again → the same seed selects the same indices from a different order, changing card faces and the mana that lands produce. Display ordering should have no effect on the pool generated for a given seed.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/card.ts
- size: line
- cause: seeded generation reads mutable exported array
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
