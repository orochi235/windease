## Themes sharing an expansion can silently replace each other's cards
- where: src/react/stories/board-cards/pool.ts:171 (cardPool)
- scenario: Add two live Core runs using the same five distinct names in different orders and different type labels, using the registration pattern in board-cards.test.ts. Both runs pass the quota and name checks. When one deals a name already printed by the other, the final lookup copies the earlier card wholesale, so the later run can inherit the first run's kind, type line and rules. Each run should retain its assigned kind and theme data, or the conflicting name should be rejected before dealing.
- evidence: read
- severity: low
- size: function
- cause: printing lookup shares an expansion/name key across independently assigned themed names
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
