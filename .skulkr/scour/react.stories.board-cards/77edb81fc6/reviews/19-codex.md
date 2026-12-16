## Expansion symbols accept combinations the renderer silently drops
- where: src/react/stories/board-cards/expansions.ts:12 (Expansion)
- scenario: Add a set with a glyph and overlaid lettering to the typed expansion catalogue → the story renders the glyph and omits the lettering because letters render only under the marks branch. A glyph plus marks also typechecks and silently drops the glyph. The type should require one usable representation and restrict letters to the SVG representation.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: independent optional fields for mutually exclusive render paths
- confidence: sure

## Dad-joke spells can print an effect that must persist after they resolve
- where: src/react/stories/board-cards/themes/people.ts:94 (DAD_JOKES)
- scenario: Generate a Mature Audiences spell and draw “Exile this. Return it at the next family gathering.” → the spell promises a delayed return of itself even though themed spells are meant to avoid ongoing effects. The untagged line remains eligible for spells, unlike the corresponding end-of-turn self-exile line in the Marginalia bank.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing permanent requirement on delayed self-return
- confidence: sure

## Marginalia spells can print a recurring trigger about their own revision
- where: src/react/stories/board-cards/themes/things.ts:78 (MARGINALIA)
- scenario: Generate a Pilcrow spell and draw “Whenever this is revised, make a copy and lose the original.” → the spell carries a recurring trigger that refers to revising the card later, despite the themed spell rule against ongoing effects. The plain string passes the spell filter.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing permanent requirement on a recurring self-trigger
- confidence: sure

## Adding a normal-sized theme can silently overfill the slot plan
- where: src/react/stories/board-cards/pool.ts:52 (themePlan)
- scenario: Register one more 5% theme alongside the current runs, using the same share as Damp or Cookout, then generate the story's 320-card pool → land plus theme shares total 101%. The generic quota becomes negative, its slot array is empty, and the generated positive slots exceed 320. The pool loop discards the shuffled tail, so a configured land or theme count can silently be lost. Validate the total or define how an oversubscribed plan is apportioned before shuffling.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: negative residual quota converted to an empty array
- confidence: sure

## PoolCard lets the same card be a land for mana and a unit for placement
- where: src/react/stories/board-cards/card.ts:57 (PoolCard)
- scenario: Add a hand-authored card to the story deal, or override a generated card with `{ ...card, kind: 'unit' }` while the source is a land → the result typechecks, `cardNode` gives it a unit's aura container, and turning it in the land band still credits mana because `creditLand` checks the independent `land` flag. The representation should give both consumers the same answer or reject the inconsistent fields.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards/pool.ts, src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: independent fields for a derived land flag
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

<!-- done: 5 findings, files read: 9 -->
