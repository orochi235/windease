## Themed spells can print flavor in place of a one-shot effect
- where: src/react/stories/board-cards/pool.ts:145 (cardPool)
- scenario: A Dating slot rolls spell and picks “Neither player can remember where they first met.” The untagged flavor makes the themed rule list nonempty, so the card prints only that line and the generic one-shot effect bank is skipped. Dating has no spell-specific effect, so the spell should draw its effect from the generic bank.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/card.ts
- size: function
- cause: flavor eligibility doubles as effect eligibility
- confidence: sure

## Joint Filing can label a one-shot spell as an ongoing effect
- where: src/react/stories/board-cards/themes/people.ts:125 (DIVORCE)
- scenario: A Joint Filing slot rolls spell, selects the pile-choice exile instruction, and draws “Effect — Ongoing” from the shared subtype list. The resulting “Spell — Effect — Ongoing” type line says the card persists even though its printed effect resolves once.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts, src/react/stories/board-cards/themes/index.ts
- size: design
- cause: shared subtype bank includes a permanent-only label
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
