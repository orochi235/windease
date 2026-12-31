## A diagonal line enlarges the reported bounds of a filled SVG path

- where: src/react/path-bounds.ts:115 (pathBounds)
- scenario: A path clip uses `M0 0H20V20H0Z M20 20L200 200`. SVG fills only the 20-by-20 square. The open diagonal closes back along itself, but both coordinate ranges are nonzero, so the reported clip bounds extend to (200, 200). An axis-aligned open line can also start contributing to the bounds when the clip is transformed by a rotation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transformed bounding-box area is treated as filled area
- confidence: sure

## SVG clip bounds include distant contours canceled by the fill rule

- where: src/react/path-bounds.ts:115 (pathBounds)
- scenario: A path clip draws a small square at the origin and a distant square twice in opposite directions, as in `M0 0H20V20H0Z M100 100H200V200H100Z M100 100V200H200V100Z`. The distant contours cancel under the default nonzero fill rule, so only the small square clips anything in. The bounds still include the distant square and make the clip appear to extend to (200, 200).
- evidence: read
- severity: low
- fix: src/clip-path.ts
- size: design
- cause: per-contour bounds are unioned without applying the fill rule
- confidence: sure

## Quarter-turn channels make content probes wider than the pane actually drawn

- where: src/react/measure.tsx:67 (MeasuredContent)
- scenario: Use a rotating packer with a height-measured pane and ordinary text chrome, leaving the chrome upright as the Pack story does. When a 200-by-80 item fits only as an 80-by-200 placement, the positioned wrapper draws it 80 px wide. The measurement div is explicitly set to 200 px from the rotation channel. Its text overflows the visible pane and the observer reports the shorter height of wide text, even though no wrapper rotates the div.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: placement channel is treated as proof that the DOM was rotated
- confidence: sure

## Replacing a class-based strategy can leave a press bound to the replacement

- where: src/react/press-binding.ts:62 (strategyDefinition)
- scenario: Register two custom strategy classes under the same strategy ID and name. Their prototype layout methods draw the same resize seam, and their prototype reduce methods use different resize increments. Swap instances through StrategyRegistryProvider while that seam is held. Object.entries sees the name but neither prototype method, so the new implementation gets the same definition and the next move runs under the replacement's reducer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: definition fingerprints omit prototype methods
- confidence: sure

## An unsigned strategy update can carry a custom press across a signature change

- where: src/react/press-binding.ts:32 (samePressStrategy)
- scenario: Hold a custom-rendered grid seam under signature `fine`. In separate renders, install the same hook functions without a signature, then install them with signature `coarse`. The custom renderer compares adjacent renders and treats each pair as equivalent. Its React key also survives both updates. A dispatch callback saved at pointer-down still dispatches under `coarse`, even though the press began under `fine`. The built-in resize handle compares with the definition captured at pointer-down and rejects that sample.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: a wildcard signature comparison is used as a transitive binding identity
- confidence: sure

## A custom seam can release an armed press after its action switches from hide to destroy

- where: src/react/press-binding.ts:200 (bindPress)
- scenario: Arm a custom-rendered strip seam while `overshoot` is `'hide'`, then set it to `'destroy'` before pointer-up. Keep the same panes and seam at the same floor. A custom renderer following the Custom seam story can read the live seam on release and destroy the pane that was armed to hide. The custom binding stays the same across the config change, while the built-in handle compares bury actions and invalidates the press.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: custom press identity omits the bury action
- confidence: sure

## Files read

src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/path-bounds.ts
src/react/placement-hosts.ts
src/react/press-binding.ts

<!-- done: 6 findings, files read: 7 -->
