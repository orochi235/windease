## Two themed runs in one set can silently redeal a card as the wrong kind
- where: src/react/stories/board-cards/pool.ts:171 (cardPool)
- scenario: Add a 1% second Mature Audiences run using the existing names from Dad Jokes in reverse order, via the same THEMES.push pattern used in board-cards.test.ts. Each run partitions its names separately, so names at opposite ends are eligible for different kinds between runs. When both runs draw a shared name with different kinds, printing reuse replaces the later slot's whole card with the earlier kind, including its placement behavior. Each slot should retain its dealt kind, or the overlapping configuration should be rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-theme name partition with set-wide printing keys
- confidence: sure

## Dad Jokes one-shots can print a line that gives them an ongoing controller
- where: src/react/stories/board-cards/themes/people.ts:89 (DAD_JOKES)
- scenario: A Dad Jokes spell can draw “You may tell this again. Its controller alone finds it funny.” The plain string survives rulesFor's spell filter and describes ongoing control of a card whose printed kind is one-shot. The line should be eligible only for permanents, as the other controller line in this same bank is.
- evidence: read
- severity: low
- fix:
- size: line
- cause: untagged permanent rule
- confidence: sure

## The turn-rule filter excludes enchantments even though their faces rotate
- where: src/react/stories/board-cards/card.ts:38 (rulesFor)
- scenario: A Cookout enchantment has the same clickable CardFace and useGameState.turn handler as a Cookout artifact. Clicking either rotates it, but the generator excludes “Only its controller may turn it” and the untap rule from the enchantment's eligible pool while accepting both for the artifact. Eligibility for a turn-dependent line should match which permanent kinds have a turn action in play.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards.test.ts
- size: line
- cause: tappable kind whitelist disagrees with card-face action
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
