## Compact SVG arc flags make workspace path bounds unavailable
- where: src/react/path-bounds.ts:102 (pathBounds)
- scenario: Set a workspace root clip to `path("M0 0 A10 10 0 0110 10 L0 10 Z")`. SVG reads the adjacent flags as 0 and 1 and the endpoint as (10, 10). The number tokenizer reads 0110 as one number, so the arity check rejects the path and workspace clipping loses its computed shape bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: number tokenizer does not distinguish arc flags from coordinates
- confidence: sure

## An omitted SVG arc can enlarge a workspace clip's bounds
- where: src/react/path-bounds.ts:127 (pathBounds)
- scenario: Set the clip path to `M0 0 H20 V20 H0 Z M100 100 A10 10 0 0 1 100 100`. An arc with coincident endpoints is omitted, so only the 20-by-20 square draws. The parser adds (100, 100) to the bounds before the arc helper detects the coincident endpoints, giving the workspace a 100-by-100 clip bound.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoint accumulation precedes the omitted-arc check
- confidence: sure

## Replacing a strategy can leave its old press bound to the new strategy
- where: src/react/press-binding.ts:30 (strategyDefinition)
- scenario: Register a custom strategy made by a factory whose reduce method closes over the unit step. Press its resize handle, then replace the registry entry with a strategy from the same factory that uses a different step while keeping the same strategy name, affordance id, and affected panes. The function source is identical, so samePress in AffordanceHandle accepts the old gesture against the new layout and the next move uses the new reducer. Click and custom affordance bindings also consume the same definition id.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: function source does not identify captured behavior
- confidence: sure

## The press binding cache retains every distinct strategy definition indefinitely
- where: src/react/press-binding.ts:17 (strategyDefinition)
- scenario: A long-lived workspace editor registers a custom layout per opened document, with the document's id in its strategy name, and renders an affordance for each one. Closing a document releases the strategy and store, but the module-level definitions map keeps the name and serialized hook source. Opening new documents grows that map without a bound or teardown.
- evidence: read
- severity: low
- fix:
- size: design
- cause: permanent strong map keyed by serialized strategy definitions
- confidence: sure

## Reordering a strategy object's fields invalidates an otherwise unchanged press
- where: src/react/press-binding.ts:32 (strategyDefinition)
- scenario: During a pointer resize, re-render the strategy registry with an equivalent strategy object assembled from the same name and the same layout and reduce functions, but with layout and reduce inserted in the opposite order. The serialized entries change, so samePress cancels the gesture even though the strategy's behavior and its affordance stayed the same.
- evidence: read
- severity: low
- fix:
- size: line
- cause: definition serialization depends on property insertion order
- confidence: sure

## A withheld measurement box can add horizontal scroll to a bounded container
- where: src/react/measure.tsx:123 (unplacedMeasureStyle)
- scenario: Render a 300px-wide store-driven Container with `overflow: auto`, a bounded shelf strategy, and a height-by-content card whose preferred size is 400px by 100px. The shelf withholds the card and supplies 400px as its measurement width. The invisible probe still has a 400px box starting at the container's left edge. Its zero height and `overflow: clip` clip the contents, but the box itself extends the scrollable width, allowing the user to scroll into empty space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the probe's own box participates in scrollable overflow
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
