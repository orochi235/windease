## Printing reuse changes the kind already dealt for a slot
- where: src/react/stories/board-cards/pool.ts:120 (cardPool)
- scenario: Generate the normal 1,200-card Dad Jokes test pool. There are 156 slots and only 18 names in that set. Once every name has a first printing and a slot rolls a kind with no compatible first printing, the fallback picks from all names and emits the chosen name's old kind. The slot should retain its dealt kind while copies retain a consistent printed identity. Core cards have the same failure on any cross-kind name collision because the artifact and unit grammars overlap and the Core path never checks compatibility.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts
- size: design
- cause: printing identity assigned after the kind draw, without a compatible-name guarantee
- confidence: likely

## Attached auras can print instructions to untap themselves
- where: src/react/stories/board-cards/themes/people.ts:98 (DAD_JOKES)
- scenario: A Dad Jokes aura can print “Untap this whenever anyone says they are done,” and a Cookout aura can print “Sacrifice a beer: untap this.” Both pass the permanent filter. Once attached, the card renders as an AuraTab with no turn action or independent tapped state, so these lines should only appear on kinds that can tap.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: untap effects tagged as general permanent effects
- confidence: sure

## Marginalia spells can describe an ongoing controller
- where: src/react/stories/board-cards/themes/things.ts:81 (MARGINALIA)
- scenario: When a Marginalia slot rolls spell, its eligible text includes “Its controller has read the thread. Its controller has not read the thread.” This gives a one-shot spell the same persistent-controller copy the other themes reserve for cards that stay in play.
- evidence: read
- severity: low
- fix:
- size: line
- cause: controller-dependent line bypasses the permanent filter
- confidence: sure

## Pool planning and set selection disagree after a theme is added
- where: src/react/stories/board-cards/pool.ts:21 (OPEN_EXPANSIONS)
- scenario: Add a 1% Core theme through THEMES.push after importing cardPool, using the same setup pattern as the existing over-allocation test. The revised total remains valid and themePlan deals the new run, but ordinary nonlands still use Core because the open expansion list was captured before the addition. A set assigned to a live theme should be reserved for that theme's nonlands.
- evidence: read
- severity: low
- fix:
- size: function
- cause: expansion eligibility cached while theme quotas read live configuration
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
