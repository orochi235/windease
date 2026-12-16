## Themed spells can print rules that require them to stay on the table
- where: src/react/stories/board-cards/themes/things.ts:197 (UNDER_THE_SINK)
- scenario: cardPool(320, 4) prints c72, Fumes In A Small Room, as a spell with “Its controller may not read the label.” The ongoing restriction has no duration on a one-shot card. The similar controller restrictions in DAD_JOKES and DEPARTURES also pass rulesFor as unrestricted strings.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: missing permanent tags
- confidence: sure

## Damp's toughness penalty includes cards with no toughness
- where: src/react/stories/board-cards/themes/things.ts:107 (DAMP)
- scenario: The default pool's c37, The Dehumidifier, says “all permanents get -0/-1” when it enters. That includes lands and artifacts, which have no power/toughness field to modify. The effect should name units with stats.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stat effect targets all permanents
- confidence: sure

## Matching a printing can replace the card kind the generator chose
- where: src/react/stories/board-cards/pool.ts:109 (cardPool)
- scenario: The default deal rolls c30 as a unit named The Man Who Owns The Tongs. The earlier c7 used that name and set for an artifact, so c30 becomes an artifact with no power or aura attachment slot. Across the default pool, the lookup overwrites 84 assigned kinds, leaving 15 spells from 17 spell rolls and 33 enchantments from 28 enchantment rolls. The pool should preserve its kind weighting while keeping cards that share a printed identity consistent.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: printing lookup overwrites an independently sampled kind
- confidence: sure

## Themed permanents print one-shot effects without a trigger
- where: src/react/stories/board-cards/themes/things.ts:199 (UNDER_THE_SINK)
- scenario: cardPool(320, 1) prints c93, The Yellow Gloves, as an artifact with “Destroy target permanent. Destroy the surface under it too.” There is no instruction for when the artifact applies the effect. The divorce line that divides permanents has the same issue, for example on the Photographs, Sorted enchantment at c25 from cardPool(320, 2). These one-shot lines need to be limited to spells or given a trigger when printed on permanents.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/card.ts, src/react/stories/board-cards/themes/people.ts
- size: function
- cause: unrestricted lines mix resolving spells with permanent abilities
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

<!-- done: 4 findings, files read: 9 -->
