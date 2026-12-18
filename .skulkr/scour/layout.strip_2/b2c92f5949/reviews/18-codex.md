## End justification can clip a pane admitted in unplaced mode
- where: src/layout/strip/placed.ts:68 (placedOf)
- scenario: In a 100px row with fixed widths 80px and 20px, gap -40px, justify 'end', and overflowMode 'unplaced', both panes are admitted. Their starts are 40px and 80px, so the first pane ends at 120px and reports 20px of overflow. Withholding the second pane would let the first fit at 20–100px.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: negative-gap admission checks starts but omits pane ends
- confidence: sure

## A non-quarter turn ignores the rotated footprint of an aspect-only pane
- where: src/layout/strip/shape.ts:62 (crossOf)
- scenario: In a horizontal strip with crossAlign 'center', at least 100px of cross space, and a pane with a fixed 100px width plus hints { aspect: 2, turn: 45 }, the pane reserves just 50px of height. At 45 degrees the rotated footprint of a 2:1 pane is square, so the height should be 100px. The pane is then scaled down to fit the incorrectly short slot.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: aspect fallback only transforms the aspect at quarter turns
- confidence: sure

## A cross-axis cap distorts a quarter-turned pane's declared aspect
- where: src/layout/strip/shape.ts:82 (placedRect)
- scenario: A horizontal strip with crossAlign 'center' places a fixed 100px-wide pane with hints { aspect: 2, turn: 90 } and no preferred or measured box in an 80px-high band. The cross-axis calculation caps the desired 200px height at 80px, then the turn fallback swaps the slot dimensions and draws an 80px by 100px pane. A proportional fit would draw it at 80px by 40px, preserving the declared 2:1 aspect.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: turn fitting substitutes the capped slot for the aspect-defined box
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 3 findings, files read: 8 -->
