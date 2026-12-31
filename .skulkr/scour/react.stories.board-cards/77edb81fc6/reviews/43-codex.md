## Themed flavor can replace the entire effect of a one-shot spell
- where: src/react/stories/board-cards/pool.ts:145 (cardPool)
- scenario: A Cookout slot rolls spell. Its sole eligible themed entry is “Cannot be countered by anyone standing near it,” which restricts how the spell can be stopped but gives it no effect if it resolves. The nonempty eligible array prevents the generic spell bank from supplying any effect. Joint Filing and Special Hazard can likewise draw flavor in place of their explicit spell effects.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/card.ts
- size: function
- cause: flavor and resolving effects share the spell-selection path
- confidence: sure

## Joint Filing gives a permanent an impossible partial return
- where: src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)
- scenario: A Joint Filing permanent prints “At end of turn, return half of this to its owner.” The permanent is one card and moves between bands as a single node. The instruction supplies no way to choose or move a half, so the player has no defined end-of-turn action.
- evidence: read
- severity: low
- size: line
- cause: the instruction treats a single permanent as divisible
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
