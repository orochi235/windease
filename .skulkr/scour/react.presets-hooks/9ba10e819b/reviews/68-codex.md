## Compact SVG arc flags discard valid workspace clip bounds
- where: src/react/path-bounds.ts:102 (pathBounds)
- scenario: A workspace clip uses the valid compact SVG path `M0 50A50 50 0 01100 50L0 50Z`. The arc's two single-digit flags are followed immediately by the endpoint's x coordinate. The tokenizer reads `01100` as one number, rejects the command, and leaves workspace geometry without the bounds of the semicircular clip.
- evidence: read
- severity: medium
- fix: src/react/path-bounds.ts
- size: function
- cause: generic numeric tokenization of arc flags
- confidence: sure

## An omitted SVG arc can enlarge the bounds of a separate contour
- where: src/react/path-bounds.ts:127 (pathBounds)
- scenario: A clip path contains `M300 300 A20 20 0 0 1 300 300 M0 0 H40 V40 H0 Z`. SVG omits the arc because its endpoints coincide. The bounds still include (300, 300), so workspace geometry gets a 300×300 box for a clip that only draws a 40×40 square.
- evidence: read
- severity: low
- fix: src/react/path-bounds.ts
- size: line
- cause: accumulating endpoints before checking whether the arc draws
- confidence: sure

## Measuring only a placed pane's width changes how its children size vertically
- where: src/react/measure.tsx:79 (MeasuredContent)
- scenario: A horizontal strip places a panel with `hints={{ sizing: { w: 'content' } }}` at a fixed cross-axis height. A child with `height: '100%'` normally fills the panel, but the measurement div in the placed path has `height: max-content` from the stylesheet. The child's percentage height loses its definite containing height and the child's layout falls back to its content height even though the panel still has its assigned height.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: function
- cause: heightByContent is applied only to the inherited-layout branch
- confidence: sure

## A held gesture survives replacement of a strategy with different captured behavior
- where: src/react/press-binding.ts:30 (strategyDefinition)
- scenario: A registry supplies a grid strategy made by a factory whose layout hook closes over a gutter-position adjustment. During a held track-seam press the app changes that adjustment and supplies a fresh strategy under the same registry key, with the same seam and participants. Both hooks stringify to the same source, so the press survives the replacement and can write using the new strategy's geometry instead of ending when the strategy changes.
- evidence: read
- severity: medium
- fix: src/react/press-binding.ts, src/react/AffordanceHandle.tsx, src/react/affordances.tsx
- size: design
- cause: function source omits captured values
- confidence: sure

## Strategy signatures accumulate across unmounted workspaces
- where: src/react/press-binding.ts:38 (strategyDefinition)
- scenario: A long-running editor opens and closes documents, building an instance-specific custom strategy with the document ID in its name. Rendering each document's custom affordances interns another signature. Closing the workspace and releasing its store and strategy leaves the signature in the module-level map, so retained strings grow with every distinct document opened.
- evidence: read
- severity: low
- fix: src/react/press-binding.ts
- size: design
- cause: process-wide strong map has no eviction or owner lifetime
- confidence: sure

## Reordering an equivalent strategy object's fields cancels an active gesture
- where: src/react/press-binding.ts:32 (strategyDefinition)
- scenario: While a grid seam is held, a React host extracts `const { layout, ...rest } = gridStrategy` and switches from `{ ...gridStrategy }` to `{ layout, ...rest }` when rebuilding its registry. Each field still has the same value and hook reference. Object enumeration moves layout to the front, which changes the signature and cancels the in-progress press despite the same behavior.
- evidence: read
- severity: low
- fix: src/react/press-binding.ts
- size: line
- cause: signature depends on property insertion order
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
