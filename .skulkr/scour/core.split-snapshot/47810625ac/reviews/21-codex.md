## Wrapping the only child of an auto-unsplit group destroys its parent
- where: src/split.ts:297 (moveIntoSplit)
- scenario: Put one pane in an unlocked, parented `autoUnsplit` x-strip and split the pane along y. The wrapper is registered in that strip and the pane moves into it. Move settlement sees the wrapper as the strip's sole remaining child and dissolves the strip, promoting the wrapper into the grandparent. The old strip should survive because its child slot was replaced, with its child count unchanged.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: slot replacement settles as an ordinary departure
- confidence: sure

## Strict splitting rejects floors based on ceilings the requested layout ignores
- where: src/split.ts:577 (assertSplitFits)
- scenario: Wrap a visible pane whose width hint caps it at 80px in its existing strip, with a strict 100px width floor and a one-column grid in a 120×240 slot. Both cells would be 120px wide, but preflight throws before grid layout. A y-strip with default cross-axis stretch likewise gives both panes 120px of width and is rejected by the same precheck. Only a strategy and axis that enforce the ceiling should use it to refuse the split.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditional ceiling check precedes strategy-specific geometry
- confidence: sure

## Strict flattening checks an existing share against the wrong width
- where: src/split.ts:626 (assertSplitFits)
- scenario: In a 400×100 filled x-strip with centered cross alignment, give the target a width share of 0.25 and aspect 1, and leave its sibling automatic. The target lays out at 100×100. Split along x with that slot and a 20×80 floor. Preflight applies the 25% share to the 100px slot and rejects the target's resulting 25px height. The committed parent would still apply that share to 400px, leaving the target at 100×100 and the new pane at 150×100.
- evidence: read
- severity: medium
- fix: src/split-types.ts
- size: design
- cause: isolated slot simulation preserves a whole-row share
- confidence: sure

## Wrapping a turned pane rotates the new split and turns the original twice
- where: src/split.ts:763 (applyWrap)
- scenario: In an x-strip, give a pane a preferred size of 160×100 and `turn: 90`, then split it along y. The outer strip now rotates the wrapper by 90 degrees and the inner strip still rotates the original by 90 degrees. The original is turned 180 degrees on screen and the added pane is sideways even though it has no turn hint. The pane's intrinsic turn should apply once and the wrapper should retain the slot footprint without rotating the new pane.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: wrapper copies an intrinsic drawing transform to preserve its footprint
- confidence: sure

## Unsplit overwrites selection changes made by a synchronous move listener
- where: src/split.ts:993 (unsplitNode)
- scenario: A stack has an active and zoomed group with one surviving child, plus a sibling tab. A `node.moved` listener selects the sibling and clears zoom when the surviving child moves up. Unsplit subsequently reapplies the captured selectors to the child, undoing both changes. The explicit selection made during the move should survive, as it does during split wrapping.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: selection replay uses a snapshot taken before move events
- confidence: sure

## Strict fit counts the reserved rectangle as a turned pane's drawn size
- where: src/split-fit.ts:39 (placementShortfall)
- scenario: Wrap a tab in an x-strip in a 300×140 slot. Give the original tab a 60×120 preferred box turned 90 degrees and set the strict height floor to 100px. The strip reserves a 120×140 rect for it but carries a 60×120 drawing box in `rect.turn`, whose rotated height is 60px. The split passes by comparing the floor with the 140px reservation, even though the pane draws only 60px high.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: floor check ignores the drawn box attached to the placement
- confidence: sure

## Strict grid refusal can report the axis that fits
- where: src/split-fit.ts:130 (gridShortfall)
- scenario: Reconfigure a 200×140 root to a two-column grid with widths [40, 160], fixed 30px rows and `align: 'between'`. An existing pane in the first column spans both rows with a 60×100 floor, and the other two panes occupy the second column. The spanning pane is 40×140, so the true shortfall is 20px on x. The diagnostic skips the tracked x-axis and computes the y span using the base gap alone, replacing the measured x failure with a report that each row needs 50px and has 30px.
- evidence: read
- severity: low
- fix: src/split.ts
- size: function
- cause: diagnostic omits space added between rows by alignment
- confidence: sure

The listed path `src/snapshot.ts` is absent from the frozen commit.

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 7 findings, files read: 3 -->
