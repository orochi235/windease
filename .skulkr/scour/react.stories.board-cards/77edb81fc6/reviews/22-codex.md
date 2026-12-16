## Repeated printings overwrite the pool's dealt nonland kinds

- where: src/react/stories/board-cards/pool.ts:112 (cardPool)
- scenario: The ordinary `cardPool(1200)` call deals 146 enchantment slots and 197 artifact slots with the seeded nonland weights. The returned pool contains 182 enchantments and 174 artifacts because each later copy takes the first printing's kind. In the board's default pool, 17 dealt spell slots become 15 printed spells. The intended mix should govern the returned cards while copies of a printing still agree.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: printing identity is resolved after independent kind selection
- confidence: sure

## Dating spells can print a permanent-style activated ability

- where: src/react/stories/board-cards/themes/people.ts:48 (DATING)
- scenario: In the default board pool, Ghost, Returning (c59 and three later copies) is a Spell with "Sacrifice a beverage: draw a card." The colon presents a repeatable activated ability, but a one-shot spell needs text that resolves on play. The untagged line lets it pass the kind filter that excludes permanent-only abilities from spells.
- evidence: read
- severity: low
- fix:
- size: line
- cause: untagged activated ability in the shared theme bank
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

<!-- done: 2 findings, files read: 9 -->
