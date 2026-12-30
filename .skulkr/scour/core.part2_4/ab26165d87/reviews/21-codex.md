## The ceiling solver skips a cheaper stacked width supplier after the first full fit
- where: src/workspace-ceilings.ts:132 (fitCeilings)
- scenario: Stack saved 100px A above saved 90px B in one column beside a flexible pane that needs the column to reach 140px. A also borders a second flexible pane opposite a saved 50px sidebar X, with its floor limiting A plus X to 150px. Give A and B enough growth room and X a 0px floor. The proportional proposal grows A and violates the second floor, so the solver tries suppliers. With A first it accepts A=140, B=90, X=10, then stops at the full ceiling score. B=140 with A=100 and X=50 attains the same score, stays within both rows' limits, and moves 50px from saved instead of 80px. The secondary objective cannot choose that fit because the second supplier is skipped.
- evidence: read
- severity: medium
- fix: src/workspace-ceilings.ts
- size: function
- cause: branch pruning ignores the secondary objective
- confidence: sure

## A connected ceiling fit can grow a locked sidebar before an unlocked one runs out
- where: src/workspace-ceilings.ts:50 (fitCeilings)
- scenario: A flexible center needs its two sidebars to hold 200px to stay within its ceiling. Both are saved at 50px. The unlocked sidebar can reach 100px and also borders a second flexible pane with no restricting limits. The locked sidebar can reach 150px and sorts first by ID. The unlocked tier can reach 150px combined. When the locked tier opens, it solves again from the roots' minimums. For 0px minimums the simplex grows the first sidebar to 150px and the unlocked one to 50px. Both that result and the 100px/100px split cost 100px of total movement, so the secondary objective leaves the extra 50px on the locked sidebar. The unlocked sidebar should reach 100px before the solver asks the locked one to grow past 100px.
- evidence: read
- severity: medium
- fix: src/workspace-ceilings.ts
- size: function
- cause: higher tiers minimize total movement without preferring movement in lower tiers
- confidence: sure

## A seam beside a narrower stacked sidebar moves half as far as the pointer
- where: src/workspace.ts:271 (resolveSeam)
- scenario: In a CSS grid, stack two left-aligned fixed-width sidebars of 100px and 200px in an auto-sized column beside one flexible center at x=200px. The upper seam is drawn at x=150px. Drag it 40px right with no limits in the way. Dispatch makes the upper sidebar 140px wide, the lower one keeps the center at x=200px, and remeasurement puts the handle at x=170px. The pointer is at x=190px. The handle should follow the pointer, as it does when both facing edges move together.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: midpoint geometry averages a moving edge with a stationary edge
- confidence: sure

## A stacked trailing sidebar can still resize after its separator announces its maximum
- where: src/workspace.ts:739 (seamAffordance)
- scenario: Put a 100px sidebar and a 200px sidebar on the trailing side of a 300px flexible center in one shared track. The seam sizing the 100px sidebar reports valueNow=300 and valueMax=300. The sidebar can still shrink to 0px via the keyboard, but its reported value stays at 300 throughout that travel because the wider sidebar holds the center fixed. A screen reader user should get a value and range that reflect the resize the separator can still perform.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: reported bounds cap the interactive range at the center's physical width
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 3 -->
