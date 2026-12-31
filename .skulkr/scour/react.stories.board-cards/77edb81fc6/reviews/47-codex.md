## The Core spell bank documents effects the board does not resolve
- where: src/react/stories/board-cards/words.ts:226 (SPELL_LINES)
- scenario: Play a Core spell printed with “Draw a card.” by dragging it from your hand onto your field with enough mana → the story moves the spell and spends its cost, and the library stays unchanged. The bank describes its lines as effects that resolve when played, so its contract should describe printed copy or the board would have to resolve the effects it prints.
- evidence: read
- severity: low
- size: line
- cause: flavor copy documented as implemented effects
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
