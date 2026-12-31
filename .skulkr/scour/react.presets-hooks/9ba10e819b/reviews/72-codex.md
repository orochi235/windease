## Diagonal line subpaths enlarge the reported bounds of a filled clip
- where: src/react/path-bounds.ts:115 (endSubpath)
- scenario: An SVG path clip uses `M0 0H20V20H0Z M50 50L100 100` → the second subpath fills no area, but its positive width and height extend the computed clip bounds to 100×100 instead of 20×20. The same problem occurs for an axis-aligned line under a rotation.
- evidence: read
- severity: low
- size: function
- cause: AABB dimensions used as a test for filled area
- confidence: sure

## Opposite or duplicate contours can report bounds for a completely empty clip
- where: src/react/path-bounds.ts:115 (endSubpath)
- scenario: A clip path uses `M0 0H20V20H0Z M0 0V20H20V0Z` → opposite winding cancels the two coincident contours in the actual clip, but unioning their bounds reports a 20×20 region. Coincident contours also cancel with an even-odd fill rule, which the caller never passes to the helper.
- evidence: read
- severity: low
- fix: src/clip-path.ts
- size: design
- cause: bounds accumulated independently of fill rule and contour cancellation
- confidence: sure

## A changed strategy signature leaves custom gesture components mounted across the replacement
- where: src/react/press-binding.ts:251 (bindingKey)
- scenario: A custom grid seam starts a pointer session with `useGesture`, then the registry replaces the strategy with an otherwise identical object carrying a different `pressSignature` → `sameBinding` retires the old dispatch callback but the custom component keeps the same React key, so its unmount cancellation never runs. The old session keeps listening until release or cancellation, and a renderer that reads the latest dispatch callback can continue that old press against the replacement.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: remount key omits a field used to distinguish strategy bindings
- confidence: sure

## Presses survive a registry swap between same-named class-based strategies with different hooks
- where: src/react/press-binding.ts:55 (strategyDefinition)
- scenario: A registry switches from one class implementing the layout strategy interface to another with the same public `name` and different prototype `layout` or `dispatch` methods, while a resize seam with the same id and panes is held → `Object.entries` sees neither implementation, so the seam stays bound and subsequent moves use the replacement strategy. A replacement hook is supposed to end the press.
- evidence: read
- severity: medium
- size: function
- cause: hook comparison includes only enumerable own properties
- confidence: sure

## A composed strategy can hide a replacement inner strategy from held presses
- where: src/react/press-binding.ts:55 (strategyDefinition)
- scenario: A grid seam is held inside `pageStrategy(warp(gridStrategy, [tilt(...) ]))` and the registry swaps to the same wrapper with a different tilt → the top-level page strategy has the same name and hook source, and no signature describing its inner strategy. The held seam continues into the new projection, although replacing the same Warp directly would end the press.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts, src/layout/floating.ts, src/layout/desktop/strategy.ts
- size: design
- cause: outer strategy wrappers discard the press identity of their inner strategy
- confidence: sure

## A pane sized by both content axes can stay unplaced even though it fits when turned
- where: src/react/measure.tsx:79 (MeasuredContent)
- scenario: A bounded 100×600 shelf with `rotate: true` contains a pane with both sizing axes set to `'content'`, no preferred size, and five breakable 90px words on 24px lines → the unplaced probe wraps at the viewport width. The observer combines a roughly 470px max-content width with the wrapped 120px height, so neither orientation fits and the pane stays unplaced. Measured together at max-content the pane is roughly 470×24px and fits turned.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: width and height of the unplaced probe come from different wrapping widths
- confidence: likely

## Files read

src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/path-bounds.ts
src/react/placement-hosts.ts
src/react/press-binding.ts
<!-- done: 6 findings, files read: 7 -->
