## Compact SVG arc flags erase the workspace clip bounds
- where: src/react/path-bounds.ts:102 (pathBounds)
- scenario: Set a workspace root's CSS clip-path to `path("M0 50A50 50 0 01100 50L100 100H0Z")`. The browser draws the arc with flags 0 and 1 and endpoint (100, 50). The bounds parser reads `01100` as one number, rejects the argument count, and leaves workspace geometry without the path bounds.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: generic numeric tokenization of single-character arc flags
- confidence: sure

## A no-op arc can enlarge the workspace clip bounds
- where: src/react/path-bounds.ts:127 (pathBounds)
- scenario: Set a workspace root's CSS clip-path to `path("M0 0H20V20H0ZM100 100A10 10 0 0 1 100 100")`. The last arc has coincident endpoints and draws nothing. The parser still adds (100, 100) and reports bounds 100 by 100 for a 20 by 20 clip.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unconditional inclusion of endpoints for an omitted arc
- confidence: sure

## A held gesture survives a change to a Warp pass's captured settings
- where: src/react/press-binding.ts:30 (strategyDefinition)
- scenario: Begin a title-band drag with a registry entry built as `warp(desktopStrategy(), [tilt({ tilt: 0.3 })])`. Before release, replace the entry under the same key with the same composition at tilt 0.6. The outer name and hook source strings are identical, so the held press still matches even though pointer inversion now uses a different camera. The strategy replacement should invalidate the press.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts, src/layout/warp/tilt.ts
- size: design
- cause: function source omits captured strategy settings
- confidence: sure

## Reordering a strategy object's fields cancels an otherwise valid press
- where: src/react/press-binding.ts:32 (strategyDefinition)
- scenario: With a custom strategy in the registry, start a seam drag, then rebuild its entry with the exact same layout and dispatch hooks and values in a different property order. The signature JSON changes with property insertion order. The next press validation rejects the held seam even though the strategy behaves exactly as before.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: order-sensitive serialization of named hooks
- confidence: sure

## Strategy signatures accumulate after their stores and registries are gone
- where: src/react/press-binding.ts:17 (strategyDefinition)
- scenario: A long-lived layout editor opens and closes workspaces with custom strategies named for each saved layout and uses an affordance in each one. Each distinct name creates a permanent signature entry. Closing a workspace releases its strategy objects but the module-wide definitions map grows for the life of the app.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: unbounded strong interning of strategy definitions
- confidence: sure

## Measuring a turned preset pane feeds its border back into its width
- where: src/react/measure.tsx:65 (MeasuredContent)
- scenario: Put a bordered preset Panel with `hints.sizing.h: 'content'` in a shelf that can fit it only by turning it 90 degrees. If the upright measured width is 200px, the rotated placement's height is 200px. The measurement box takes that full width as its own content width, then the chrome observer adds the panel's two 1px borders and reports 202px. Shelf uses that measurement as the next upright width, so successive measurements can keep growing the pane or make it fail a bounded fit. The width used for wrapping should account for chrome already included in the placement.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: outer placement extent reused as content-box width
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
