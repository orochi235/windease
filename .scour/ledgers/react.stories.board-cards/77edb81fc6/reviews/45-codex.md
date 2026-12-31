## Printed one-shot spell instructions never resolve
- where: src/react/stories/board-cards/words.ts:227 (SPELL_LINES)
- scenario: Draw a Core spell that says “Draw a card,” then pay its printed cost by dropping it into your field. The story debits mana and leaves the spell sitting in the row as a turnable card. The library count does not change. The instruction should resolve when the spell is played, as the spell bank promises.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: one-shot effects exist only as printed text
- confidence: sure

## Joint Filing can print a one-shot spell as an ongoing effect
- where: src/react/stories/board-cards/pool.ts:144 (cardPool)
- scenario: A Joint Filing slot draws the spell kind and picks the Divorce subtype “Effect — Ongoing.” The resulting type line reads “Spell — Effect — Ongoing” even when its rules say to divide the permanents into piles and exile one immediately. The subtype should describe a one-shot action for this kind.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/index.ts, src/react/stories/board-cards/themes/people.ts
- size: design
- cause: themed subtype selection ignores card kind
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
