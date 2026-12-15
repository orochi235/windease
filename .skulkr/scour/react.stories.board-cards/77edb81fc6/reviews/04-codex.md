## Reliquaries lose their motif when the card name uses the plural
- where: src/react/stories/board-cards/generators.ts:42 (fantasyPlural)
- scenario: The core spell name generator can print “Egg Cup of Reliquaries.” The art lookup scans for the longest matching noun and knows “Reliquary” and “Egg Cup.” The plural changes the stem, so the longer noun is missed and the print shows an egg cup instead of the reliquary. Regular plurals retain their singular motif lookup.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: function
- cause: motif lookup omits stem-changing plurals
- confidence: sure

## Core auras omit the instruction for the drop they require
- where: src/react/stories/board-cards/generators.ts:154 (textFor)
- scenario: Draw a Core aura and inspect it before playing it. Its text describes an “Attached unit” but gives no instruction to drop the aura onto a unit. The board applies the same attachment-only drop rule to Core and themed auras, while themed auras explicitly say “Attach to a unit.” Core auras should give the same play instruction.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts
- size: line
- cause: attachment instruction is added only on the themed text path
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
