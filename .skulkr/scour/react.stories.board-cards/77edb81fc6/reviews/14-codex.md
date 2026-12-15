## Non-unit cards can print combat rules for themselves
- where: src/react/stories/board-cards/pool.ts:101 (cardPool)
- scenario: The default pool prints The Man Who Owns The Tongs as an artifact with no power or toughness and the line “Gets +1/+1 for each guest who has stopped talking.” The same draw path can give a Dating artifact “Cannot block, cannot be blocked, simply stops replying” or a Core spell “Blocks only on the near side of the ditch.” Give self-combat copy to units and use kind-appropriate copy elsewhere.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts, src/react/stories/board-cards/words.ts, src/react/stories/board-cards/themes/index.ts, src/react/stories/board-cards/themes/people.ts, src/react/stories/board-cards/themes/things.ts
- size: design
- cause: rules lines are sampled independently of card kind
- confidence: sure

## Two copies of the same land from the same set produce different mana
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: In the default pool, c42 and c50 are both Silage Clamp from Keep Dry. Turning c42 produces America mana and turning c50 produces Hush mana. Both cards have the same name and set symbol, and the foil copy changes the mana the land produces. Reuse the land's printed identity within the set or give functionally different lands distinct names.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: function
- cause: printing reuse excludes lands
- confidence: sure

## Aura instructions omit the drop target's ownership restriction
- where: src/react/stories/board-cards/pool.ts:101 (cardPool)
- scenario: One Stop Early says “Attach to a unit.” A player with enough mana can try the instruction on a visible opposing unit, but the board refuses that target in unitAccepts. The printed instruction should say to attach the aura to a unit on the player's own side.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards.test.ts
- size: line
- cause: printed target description omits ownership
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
