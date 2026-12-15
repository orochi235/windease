## Centered and space-between seam bounds overstate reachable travel
- where: src/layout/strip/bounds.ts:43 (boundsFor)
- scenario: Two fixed 100px panes in a 400px centered strip put the first seam at x=200. The advertised lower bound allows 100px of leftward travel, but shrinking the first pane to zero moves the seam only 50px because half the released space precedes it. This also survives admission limiting: in a 300px centered unplaced strip with fixed widths A=100, B=250, C=100, A can shrink to just over 50px before B appears. The advertised range then allows about 50px of travel when only about 25px is reachable. Later seams in a roomy space-between strip have the same mismatch.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/admission.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: bounds use extent changes as seam displacement under justification
- confidence: sure

## A stepped neighbor drag can resize a pane outside the pair
- where: src/layout/strip/drag/stored.ts:152 (pinRest)
- scenario: A 304px strip has fixed widths A=100, B=104, C=100, B has a 94px minimum, and the strip uses step: 10 and resizeMode: 'neighbor'. Initially B keeps its 4px rounding remainder and the widths render as stored. Moving the A/B seam 10px right proposes A=110 and B=94. B rounds up to 100 because 90 is below its minimum, and the row assigns the -6px remainder to C. pinRest then stores C's original 100, which it already had, so the visible result is 110/100/94 instead of a trade confined to A and B. C shrinks even if resize-locked.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts, src/layout/strip/drag/admission.ts
- size: design
- cause: pinning a stored extent does not constrain the rendered rounding remainder
- confidence: sure

## A stepped drag jumps before the pointer is closer to the next seam position
- where: src/layout/strip/drag/dispatch.ts:113 (dispatchStrip)
- scenario: A 215px centered strip has two fixed 100px panes and step: 20. The seam starts at x=107.5. A pointer move to x=113 is 5.5px from the current seam and 7px from the next attainable seam at x=120. The dispatcher converts travel to an 11px width change and rounds A up to 120px, jumping past the pointer even though the current seam is closer. This occurs where one step crosses the boundary between a roomy and a full row.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: rounds extent before comparing rendered seam positions
- confidence: sure

## A small drag can skip an off-step current seam in overlap mode
- where: src/layout/strip/drag/travel.ts:126 (overlapResizeTarget)
- scenario: In a 104px strip with step: 10, resizeMode: 'neighbor', and overflowMode: 'overlap', an automatic first pane and a fixed 50px second pane render at 54px and 50px. The first seam is at x=54. A drag to x=56 chooses x=60 by comparing only x=50 and x=60, even though the current x=54 is closer and can be held. The ordinary neighbor path has the same issue when it rounds an off-step base in the direction of motion.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: current off-step seam excluded from snap candidates
- confidence: sure

## The redistribute option promises a single placement write but can write siblings
- where: src/layout/strip/config.ts:27 (StripConfig.resizeMode)
- scenario: A consumer registers placement controls for two fixed 100px panes in a 200px strip and uses redistribute. Growing the first pane by 20px writes the second pane at 80px as well so the first can render at 120px. The option documentation says redistribute writes only the dragged child, so it gives consumers the wrong expectation about which placement owners get called.
- evidence: read
- severity: low
- fix:
- size: line
- cause: option documentation predates sibling placement writes
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 5 findings, files read: 7 -->
