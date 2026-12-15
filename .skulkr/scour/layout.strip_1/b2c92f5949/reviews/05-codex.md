## The first resize of an overflowing scroll strip can shrink a preferred-size sibling
- where: src/layout/strip/drag/admission.ts:173 (redistributeResize)
- scenario: Two panes each prefer 150px in a 200px horizontal scroll strip and start at 150px each. Drag the first seam 20px right. The first stored size switches the row off preferred sizing, so the second pane falls to 30px and the overflow disappears. The first pane lands at 170px and its seam moves exactly 20px, so the proposal skips pinning the other pane. The scroll row should keep the second pane at 150px and grow its overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll resize preservation depends on whether the dragged seam tracks correctly
- confidence: sure

## A stepped neighbor drag can give the rounding remainder to an unrelated pane
- where: src/layout/strip/drag/stored.ts:143 (pinRest)
- scenario: In a 286px strip with 10px steps and neighbor resizing, store pane widths of 100px, 86px and 100px, with a 96px maximum on the middle pane. Drag the first seam left 10px. The two writes request 90px and 96px, but layout snaps the middle pane to 90px and gives the third pane 6px. The pinning loop adds a 100px write for the third pane, which is already its stored width and cannot prevent it from rendering at 106px. Only the first two panes should change, to 90px and 96px.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts
- size: function
- cause: the step allocator loses track of the intended remainder when the nearest step exceeds the receiving pane's cap
- confidence: sure

## The admission search can miss the final safe whole step before a zero share
- where: src/layout/strip/drag/admission.ts:68 (admittedTarget)
- scenario: Use a 120px unplaced strip with neighbor resizing and a 10px step. Give the first pane a stored width of 100px and the second pane share 1 and a preferred width of 8px. The second pane renders at 20px. A 110px first pane is admissible because 110 + 8 fits, and a 120px first pane looks admissible only because the second pane becomes explicit 0px. The continuous probe correctly rejects the approach to 120px, but rounding the midpoint of 100px and just under 120px down to a step returns 100px and terminates the search. The bounds and a large drag stop at 100px even though a 110px first pane would keep both panes admitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the midpoint rounds back to the held extent before the last interior step has been tested
- confidence: sure

## A centered seam can ignore the nearest step when a full row first gains slack
- where: src/layout/strip/drag/dispatch.ts:116 (dispatchStrip)
- scenario: Start with two fixed 100px panes in a 200px strip with center justification and a 10px step. Move the pointer 4px left from the seam. A first-pane width of 90px creates 10px of slack and moves the seam 5px left, putting it 1px from the pointer. The preliminary width-only snap rounds 96px back to 100px, so dispatch skips the justification adjustment and leaves the seam 4px from the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the width snap runs before checking how the first shrink step would move the seam
- confidence: sure

## Redistribute mode documents a single placement write but routinely writes sibling placements
- where: src/layout/strip/config.ts:27 (StripConfig.resizeMode)
- scenario: With two fixed 100px panes in a 200px default strip, drag the first seam right by 20px. The nominal first-pane-only write would squeeze both widths and miss the pointer, so the strategy proposes 120px for the first pane and 80px for the second. A caller using controlled placement must also handle the second pane's change callback to get the expected layout. The option description promises that only the dragged child is written.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the option description omits explicit sibling writes on the redistribution path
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
