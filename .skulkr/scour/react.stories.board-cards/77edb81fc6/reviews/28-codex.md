## Exhausting a theme's compatible names silently changes the kinds of its cards
- where: src/react/stories/board-cards/pool.ts:105 (cardPool)
- scenario: A run can claim all its names before a later slot rolls a less frequent kind such as spell. The empty compatible list makes the slot pick from names already assigned to other kinds. Reusing the first printing at line 120 then replaces the rolled spell with an existing permanent, losing its spell type line and eligible spell text. The pool should preserve the rolled kind while keeping copies of the same named printing consistent.
- evidence: read
- severity: medium
- size: design
- cause: name exhaustion falls back to incompatible printings
- confidence: sure

## Generic units and spells can overwrite each other's rolled kind
- where: src/react/stories/board-cards/pool.ts:106 (cardPool)
- scenario: Both the unit and spell name generators can produce “Belgian Wyrm.” If a Core unit gets that name and a later Core spell rolls it, the generated spell comes out as a copy of the unit, with the unit's cost, power and rules. Choosing an available name for the spell would preserve both its rolled kind and the established printing.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/generators.ts
- size: function
- cause: overlapping generic name banks with no kind check before printing reuse
- confidence: sure

## Themed spells can print rules that assume they stay in play
- where: src/react/stories/board-cards/themes/things.ts:166 (DEPARTURES)
- scenario: Departures can roll a spell with “Return this to its owner. It will not be back tonight.” or “Exile this. It was going that way anyway.” Marginalia likewise allows a spell to say “Its controller has read the thread. Its controller has not read the thread.” These strings pass spell filtering even though they apply to the card as a permanent. Eligible spell text should describe a one-shot effect or be flavor that makes sense for the kind.
- evidence: read
- severity: low
- size: line
- cause: permanent-only rules entered as unconditional strings
- confidence: sure

## Turn-dependent rules appear on cards excluded by the tappable rule filter
- where: src/react/stories/board-cards/themes/things.ts:142 (COOKOUT)
- scenario: A Cookout aura can print “Sacrifice a beer: untap this.” and a Dad Jokes aura can print “Untap this whenever anyone says they are done.” Both lines only require a permanent. The same aura is excluded from explicit tap rules by rulesFor, so the two forms of turn-dependent rule disagree about eligible cards.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/themes/people.ts
- size: line
- cause: turn-dependent text bypasses the tappable requirement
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
