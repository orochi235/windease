## A rotated zero-area SVG subpath expands the workspace seam clip
- where: src/react/path-bounds.ts:116 (pathBounds / endSubpath)
- scenario: Clip a workspace with `path("M0 0 H40 V30 Z M20 350 H300")` and rotate its ancestor 30 degrees relative to the workspace axes. The trailing open line fills nothing. Its transformed bounding box has positive width and height, so it widens the clipping rectangle far past the triangle and can leave the seam hit area active outside the filled shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill degeneracy tested on the projected axis-aligned bounding box
- confidence: sure

## Replacing a class-based strategy's reducer leaves the old seam press active
- where: src/react/press-binding.ts:63 (strategyDefinition)
- scenario: Supply a class instance as the grid strategy in StrategyRegistryProvider, with an own name field and layout and reduce prototype methods. While a track seam is held, switch to an instance of a second strategy class with the same name and layout but a different prototype reduce method. Both instances satisfy LayoutStrategy. The press definition sees only the own fields and treats the swap as equivalent. The next pointer sample can run the replacement reducer with the original press, even though replacing the same hook on an object literal would end the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy fingerprint omits prototype hooks
- confidence: sure

## Changing a click control's accessible name cancels an otherwise valid press
- where: src/react/press-binding.ts:197 (clickAction)
- scenario: A custom strategy renders a click affordance with the stable id `refresh` and a whole accessible `name` such as “Refresh 2 results”. A third result arrives while the pointer is held on the button and the strategy changes only the name to “Refresh 3 results”. The reducer still handles the same refresh command, but the binding reports a new action and the default button discards the pending click.
- evidence: read
- severity: low
- fix:
- size: design
- cause: accessible name doubles as click action identity
- confidence: sure

## Files read

src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/path-bounds.ts
src/react/placement-hosts.ts
src/react/press-binding.ts

<!-- done: 3 findings, files read: 7 -->
