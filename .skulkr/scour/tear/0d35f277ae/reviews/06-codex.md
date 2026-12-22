## An older floating host can override the active non-floating host
- where: src/tear/hosts.ts:157 (floatContext)
- scenario: Mount two measured ContainerHosts for one parent with different registries for its strategy ID, first desktop and then strip. The active layout host resolves strip, but floatContext skips that host and returns desktop. Wrapping a strip child that carries x/y from a previous move then treats those coordinates as desktop float metadata and clears them.
- evidence: read
- severity: medium
- fix: src/tear/hosts.ts, src/focus/strategy-visibility.ts
- size: function
- cause: host selection filters by float capability before deciding ownership
- confidence: sure

## A sized refloat can preserve the first float's fixed size as the pane's original size
- where: src/tear/float.ts:210 (evaluateFloatPlacement)
- scenario: Use a float hook that declares and writes placement.size, as the custom hook in src/tear.test.ts does. Float a pane with no fixed size without input.size so the hook writes a fixed size. Float it again in the same parent with input.size, then dock it with that strategy. The second float saves the hook-written size as priorPlacementSize, and docking restores it inside the stack. The pane should return to having no fixed placement size.
- evidence: read
- severity: medium
- fix: src/tear/float.ts, src/tear/metadata.ts
- size: design
- cause: same-parent refloat has no provenance for a fixed size written by an unsized float
- confidence: sure

## Wrapping a floating pane can use a different size from its drawn window
- where: src/tear/wrap.ts:27 (wrapSize)
- scenario: Float a 100×80 fixed-size tab without input.size under floatingStrategy, with an existing 240×160 preferred size and no natural measurement. The strategy draws it at 240×160, since its preferred size wins over the fixed placement size. Stack another pane onto it. wrapSize picks the fixed 100×80 through itemSize, and captureSlot gives the new wrapper that preferred size. The floating window shrinks on stacking instead of keeping its slot's 240×160 footprint.
- evidence: read
- severity: medium
- fix: src/tear/wrap.ts, src/layout/floating.ts
- size: function
- cause: replacement sizing uses the generic size precedence instead of the floating strategy's precedence
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 3 findings, files read: 7 -->
