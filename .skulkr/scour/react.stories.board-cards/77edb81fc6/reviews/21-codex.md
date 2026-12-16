## Reusing the first printing overrides the kind and rarity rolls for later cards
- where: src/react/stories/board-cards/pool.ts:112 (cardPool)
- scenario: A normal 320-card pool allocates 42 Dad Jokes slots to a bank of 18 names. If the first Nacho Cheese roll is a common unit and a later Nacho Cheese roll is a mythic aura, the second slot also yields a common unit. The delivered pool inherits the rolls for whichever copies were encountered first, so the kind weights used to stock the board and the rarity weights no longer govern each dealt slot as intended.
- evidence: read
- severity: medium
- fix: src/react/stories/board-cards/generators.ts, src/react/stories/board-cards.test.ts
- size: design
- cause: printing canonicalization happens after independent slot rolls
- confidence: sure

## Themed spells can carry instructions that need the card to stay in play
- where: src/react/stories/board-cards/themes/people.ts:94 (DAD_JOKES)
- scenario: When a Dad Jokes slot rolls a spell, the rules filter can give it “Exile this. Return it at the next family gathering.” The line describes returning the card after it has left play, an ongoing effect on a one-shot spell. Other untagged lines likewise let a Marginalia spell say “Whenever this is revised, make a copy and lose the original.” Spell slots should draw only text that fits their one-shot role.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/things.ts
- size: line
- cause: persistent self-referential rules are stored as unrestricted strings
- confidence: sure

## An attached aura can print a tap ability the board gives it no way to use
- where: src/react/stories/board-cards/themes/things.ts:201 (UNDER_THE_SINK)
- scenario: An Under the Sink card rolls Aura and receives “Tap: remove anything. Ask no further questions.” The card also directs the player to attach it to a unit. Once attached, the board renders an AuraTab whose click opens inspection, while only the separate CardFace invokes the turn action. The printed ability calls for a gesture the aura cannot perform in play.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/card.ts, src/react/stories/board-cards/themes/people.ts
- size: design
- cause: permanent rule eligibility treats attached auras as turnable permanents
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
