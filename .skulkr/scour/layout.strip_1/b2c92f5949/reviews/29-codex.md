## Neighbor resizing stalls inside a negatively gapped end-aligned row
- where: src/layout/strip/drag/dispatch.ts:105 (proposeStrip)
- scenario: In a 300px strip with `justify: 'end'`, `resizeMode: 'neighbor'`, a -100px gap, and fixed widths 200px and 50px, the first seam starts at x=300. A 20px left drag proposes widths 180px and 70px. The second pane still ends inside the first, so end alignment leaves the seam at x=300 and dispatch rejects the proposal. Widths 130px and 120px conserve the same total and put the seam at the requested x=280. The neighbor path needs to resolve travel against the occupied row geometry with static negative gaps too.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: neighbor width delta treated as seam travel
- confidence: sure

## The fill option documents the wrong behavior for an unmeasured content pane
- where: src/layout/strip/config.ts:7 (StripConfig.fill)
- scenario: A headless strip lays out a content-width pane with a 120px preferred width and no measurement beside a sibling with a stored pixel width. The comment says the stored size switches the entire squeeze row away from preferred sizes. The unmeasured content pane still requests 120px through `unhintedAxis`, even with ample room. The option comment should identify the fallback it retains.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: blanket description omits content fallback
- confidence: sure

## An overlapping row disables growth of its leading fill pane
- where: src/layout/strip/drag/admission.ts:138 (seamPlan)
- scenario: In a 250px strip using `overflowMode: 'overlap'` and the default resize mode, put a fill pane with a 200px minimum before a pane with a stored width of 100px. They render at 200px and 100px with a 50px overlap. A right drag after the fill pane has no effect. The seam plan rules out the writable following pane while the row overlaps, and the ordinary overlap path proposes a size for the fill pane that storage discards. Shrinking the following pane to 30px would let the fill pane grow to 220px and put the seam 20px to the right.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: fill routing assumes a width trade starts in a nonoverlapping row
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 3 findings, files read: 7 -->
