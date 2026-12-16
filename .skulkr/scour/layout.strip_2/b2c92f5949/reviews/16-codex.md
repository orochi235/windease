## Scrolling puts coincident sticky seam slices back on top of each other
- where: src/layout/strip/handles.ts:187 (stickTo)
- scenario: A horizontal scrolling strip has sticky panes A and B sized at 100 and 0px, followed by a wide nonsticky pane, with no gap. The seams after A and B share a logical edge at 100px, so layout divides their visual band into slices at x=98 and x=100. Both slices receive the same sticky inset of 98px and end up superimposed once the row scrolls by at least 2px. Each slice should retain its offset from the shared edge while it sticks.
- evidence: read
- severity: medium
- size: line
- cause: sticky inset uses the full seam's offset for every slice
- confidence: sure

## Resize seams can consume the entire band available to reveal a hidden pane
- where: src/layout/strip/handles.ts:87 (revealHandles)
- scenario: A horizontal neighbor strip configured with overshoot 'hide' already has a hidden child. Resize its viewport to 12px while four remaining panes with floors of 2, 4, 4 and 2px occupy it without gaps. The three 4px seams exactly cover [0,12], so the layout emits no reveal affordance for the hidden child. A reveal should remain operable while the strip has positive extent.
- evidence: read
- severity: low
- size: function
- cause: reveal allocation gives the entire available band to existing seams
- confidence: sure

## Step remainder gives a default-zero pane visible width
- where: src/layout/strip/step.ts:68 (stepped)
- scenario: A strip uses fill false, defaultItemSize 0 and step 10. Pane A has placement.size.w of 24px and pane B has no size or hints. In a roomy row the unstepped sizes are 24 and 0. Snapping leaves a 4px remainder, which the reverse adjustment order gives to B because it excludes only a zero stored in placement.size. B renders at 4px even though the configured default gives it no extent.
- evidence: read
- severity: low
- size: line
- cause: remainder eligibility distinguishes zero by its storage location instead of its resolved request
- confidence: sure

## Headless focus can select a pane that always lays out at zero extent
- where: src/layout/strip/strategy.ts:67 (shownChildren)
- scenario: A headless strip uses fill false and defaultItemSize 0. Its closing panel has a stored 100px main-axis size and its only sibling has no sizing hints. The store's focus successor query calls shownChildren without a viewport, and the sibling passes because it has neither a requested size nor a max. The sibling can receive successor focus even though the strip assigns it zero extent at every viewport size. With a viewport the strategy excludes that same pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: headless focus eligibility omits the row's intrinsic sizing rules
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

<!-- done: 4 findings, files read: 8 -->
