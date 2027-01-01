## A rotated line-only subpath enlarges the clip bounds
- where: src/react/path-bounds.ts:115 (pathBounds)
- scenario: Clip a pane with `path("M0 0 H40 V30 Z M20 350 H300")` and rotate the pane 30 degrees. The second subpath is a line and fills nothing, but its transformed endpoints differ on both axes, so the reported clip bounds extend down to that line and can leave a seam exposed outside the filled triangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill degeneracy tested using transformed bounding-box dimensions
- confidence: sure

## A custom affordance keeps its mounted press state when the strategy signature changes
- where: src/react/press-binding.ts:251 (bindingKey)
- scenario: Render a custom resize handle under `warp(stripStrategy, [tilt(camera)])`, press it, then change the tilt angle while leaving the seam and its panes intact. Both strategies have the same definition ID but different press signatures. The wrapper retires the old dispatch callback, yet the React key stays the same. A rendered component that keeps the pointer origin in a ref and dispatches moves through its current prop retains that origin and can continue the old press under the new strategy.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: React key omits the behavior signature used by binding comparison
- confidence: sure

## Replacing a class-based strategy can leave a press bound to different gesture code
- where: src/react/press-binding.ts:62 (strategyDefinition)
- scenario: Register a custom strategy instance through StrategyRegistryProvider, then swap it for an instance of another implementation with the same name during a resize. If both classes declare their layout and resize hooks as prototype methods, keep the same affordance and pane IDs, and do not set the optional pressSignature, Object.entries sees the same own fields for both. The held press survives and its next sample invokes the replacement's resize hook. Changing a hook should end the press, as it does when the same implementations use object-literal methods.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy fingerprint enumerates only own enumerable properties
- confidence: sure

## A quarter-turned pane sized by content on both axes measures its height at the swapped width
- where: src/react/measure.tsx:73 (MeasuredContent)
- scenario: In a shelf with rotation enabled, give a text card a 120 × 30 preferred size and `sizing: { w: 'content', h: 'content' }`. In a 100px-wide viewport the shelf can turn it into a 30 × 120 slot. The width probe temporarily reads max-content, but the measurement box otherwise wraps at the slot's 30px width and reports the resulting many-line height to the packer. The text should wrap at the 120px upright width, as it already does when only height is content-sized.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: max-content width probing disables the persistent upright width
- confidence: sure

## Files read

src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/path-bounds.ts
src/react/placement-hosts.ts
src/react/press-binding.ts

<!-- done: 4 findings, files read: 7 -->
