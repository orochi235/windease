## Redistribute seams advertise extents that would change which panes fit
- where: src/layout/strip/bounds.ts:46 (boundsFor)
- scenario: In a 300px unplaced strip with fixed panes A=100, B=250, C=100, the row shows A and C. The seam after A advertises a 0px minimum. Home or a drag to that stop lands near 50px, because at 50px B would fit and displace C. The advertised minimum should be the reachable endpoint, as it is for neighbor seams.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/admission.ts
- size: design
- cause: redistribute bounds skip the admission check used when applying the resize
- confidence: sure

## The default toolbar size stops applying after a pane acquires a stored size
- where: src/layout/strip/config.ts:12 (StripConfig.defaultItemSize)
- scenario: In a 300px strip using the default config, a pane with preferred width 100px sits beside a hintless pane advertised to default to 0px. Once the first pane has a stored width of 100px, the hintless pane fills the remaining 200px. Passing the documented default explicitly as defaultItemSize: 0 keeps the second pane at 0px in the same row.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: line
- cause: the mixed-row path distinguishes an omitted default from explicit zero
- confidence: sure

## Centered seams overshoot when a fill sibling reaches its cap during a drag
- where: src/layout/strip/drag/dispatch.ts:144 (dispatchStrip)
- scenario: In a 300px centered strip, A has a stored width of 200px and B fills up to a 150px maximum. The seam starts at x=200. Dragging it 80px left gives A a width of 40px and B 150px, moving the seam to x=95. A width of 90px would put it at the requested x=120. The first 50px of shrink goes to B before centering starts, so only the remaining travel should be doubled.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: free-space compensation treats a fill sibling's remaining capacity as zero
- confidence: sure

## Resizing two proportional panes converts them to pixels when an untouched share is capped
- where: src/layout/strip/drag/stored.ts:93 (toStored)
- scenario: Four equal shares A, B, C and D at 350px render as 100, 100, 50 and 100px when C is capped at 50px. With neighbor resizing, drag the A–B seam right by 20px. A and B land at 120px and 80px but are stored as pixel sizes, losing proportional resizing. Shares of 0.6 and 0.4 reach the same extents while preserving C and D's original 0.5 shares.
- evidence: read
- severity: medium
- size: function
- cause: share repair includes capped siblings in the common normalization weight
- confidence: sure

## A capped trailing pane makes a full-row seam resize panes ahead of it
- where: src/layout/strip/drag/dispatch.ts:182 (dispatchStrip)
- scenario: In a 300px start-aligned strip, A fills, B has a stored width of 100px, and C has a stored width of 100px and a 105px maximum. All start at 100px. Drag the seam after B left by 20px. The fallback grows C by 5px and A by 15px, leaving the seam at x=195 instead of x=180. Holding A at 100px and letting the unused 15px collect at the end would let the seam follow the pointer.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: redistribution sends unabsorbed shrink to panes before a seam even when the row can open behind it
- confidence: sure

## Stepped overlap drags can snap to the seam position farther from the pointer
- where: src/layout/strip/drag/dispatch.ts:126 (dispatchStrip)
- scenario: In a 215px strip with two fixed 100px panes, justify: 'center', overflowMode: 'overlap', and step: 10, the first seam starts at x=107.5. Move the pointer to x=116. A width of 110px puts the seam at x=112.5, which is 3.5px away. A width of 120px puts it at x=120, which is 4px away. Dispatch finds a continuous width of 116px and rounds it up to 120px, even though the documented nearest seam step is the 110px width.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: rounding after inverting a seam-position curve whose slope changes between steps
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 6 findings, files read: 7 -->
