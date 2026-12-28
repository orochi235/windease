## A same-name strategy replacement can inherit an in-flight press
- where: src/react/press-binding.ts:30 (strategyDefinition)
- scenario: Replace a registry strategy during a held resize with a new instance from the same factory that captures a different resize step. Keep the registry key, strategy name, affordance ID, and affected panes unchanged. The hooks have identical source text and the press keeps its binding ID, so subsequent pointer input can reach the replacement instead of canceling the old press.
- evidence: read
- severity: medium
- fix: src/react/press-binding.ts
- size: design
- cause: function source omits captured values
- confidence: sure

## Strategy definition strings survive registry and store teardown
- where: src/react/press-binding.ts:17 (strategyDefinition)
- scenario: A long-lived editor opens and closes documents with custom strategy factories named from each document or plugin instance. Each distinct strategy used for an affordance leaves its name and serialized hook source in the module-level map even after the document, store, and registry are collected.
- evidence: read
- severity: low
- fix: src/react/press-binding.ts
- size: design
- cause: unbounded strong interning map
- confidence: sure

## A no-op arc can enlarge workspace clip bounds
- where: src/react/path-bounds.ts:127 (pathBounds)
- scenario: A CSS clip path contains a 100px square followed by `M 500 500 A 20 20 0 0 1 500 500`, as can happen when an animated arc collapses at one end of its range. SVG omits an arc with coincident endpoints, but the bounds include (500, 500), so the workspace can treat fully clipped space as available.
- evidence: read
- severity: low
- fix: src/react/path-bounds.ts
- size: line
- cause: endpoints counted before checking for omitted arcs
- confidence: sure

## Equivalent strategy objects can cancel a held press when their property order changes
- where: src/react/press-binding.ts:32 (strategyDefinition)
- scenario: A React host rebuilds a custom strategy on render and moves its unchanged layout and reducer hooks between a base object and a final spread. Both renders expose the same name and function references, but in different property insertion order. The fingerprint changes and an active resize is canceled despite the identical strategy behavior.
- evidence: read
- severity: low
- fix: src/react/press-binding.ts
- size: line
- cause: property insertion order included in strategy fingerprint
- confidence: sure

## Compact SVG arc flags fail to parse
- where: src/react/path-bounds.ts:102 (pathBounds)
- scenario: A compact clip path uses `M0 50A50 50 0 01100 50Z`. The arc encodes flags 0 and 1 followed by endpoint (100, 50). The generic number matcher consumes `01100` as one number and rejects the path, so the workspace leaves the clip out when the computed style supplies that spelling.
- evidence: read
- severity: low
- fix: src/react/path-bounds.ts
- size: function
- cause: arc flags parsed as unrestricted numbers
- confidence: sure

## An unplaced measured pane can still paint fixed descendants
- where: src/react/measure.tsx:125 (unplacedMeasureStyle)
- scenario: A content-sized pane contains inline fixed-position chrome with `visibility: visible`, such as an open overlay. When pagination unplaces the pane, it remains mounted for measurement. The descendant overrides inherited visibility and, with a viewport containing block, escapes the zero-height wrapper's overflow clip. Its overlay stays visible after the pane leaves the page.
- evidence: read
- severity: low
- fix: src/react/measure.tsx
- size: function
- cause: concealment relies on inherited visibility and overflow clipping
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
