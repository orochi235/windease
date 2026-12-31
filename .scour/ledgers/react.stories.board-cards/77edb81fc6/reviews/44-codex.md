## Flame Broiled prints a controller-only turn rule that the board lets either side ignore
- where: src/react/stories/board-cards/themes/things.ts:136 (COOKOUT)
- scenario: Inspect an opponent-side Cookout permanent printed with the controller-only turn rule, then click its face. CardFace calls turn for the opponent's card and the turn handler rotates it without checking ownership. The printed restriction says the local player cannot turn that card.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx if retaining the restriction
- size: line
- cause: printed ownership restriction has no corresponding turn check
- confidence: sure

## A Joint Filing permanent instructs its owner to return half of a single card
- where: src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)
- scenario: Read the end-of-turn instruction on a Joint Filing permanent that draws this line. The instruction refers to half of the permanent itself. Each printing is a single card, and the text identifies no separable object, counters, or value to halve. The instruction needs a returnable object to resolve.
- evidence: read
- severity: low
- fix:
- size: line
- cause: end-of-turn instruction refers to an indivisible card
- confidence: sure

## Second Harvest prints a no-look restriction on a card that remains open to repeat inspection
- where: src/react/stories/board-cards/themes/people.ts:40 (DATING)
- scenario: Play a Second Harvest permanent with the unmatched rule, then open its inspection view, close it, and open it again. The permanent remains face-up and both inspections are available even though its printed entry rule forbids looking at it again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: printed visibility rule contradicts face-up permanent behavior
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
