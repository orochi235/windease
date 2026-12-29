## Compact SVG arc flags cause the workspace to discard the clip bounds
- where: src/react/path-bounds.ts:102 (pathBounds)
- scenario: A workspace root uses a CSS path such as path("M0 0 A50 50 0 0150 50 L0 50 Z"). SVG reads the adjacent flags as 0 and 1 and the endpoint as (50, 50). The generic number matcher consumes 0150 as one number, rejects the arc's argument count, and the workspace falls back to bounds that ignore the clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic numeric tokenizer for single-character arc flags
- confidence: sure

## An omitted SVG arc can enlarge the workspace clip bounds
- where: src/react/path-bounds.ts:127 (pathBounds)
- scenario: A generated clip path contains a visible rectangle at the top and a second subpath such as M20 350 A10 10 0 0 0 20 350. SVG omits that arc because its endpoints coincide. The bounds include (20, 350) anyway, so the workspace can extend its separator below the visible rectangle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoints added before checking whether an arc draws
- confidence: sure

## Replacing a strategy with different captured behavior can carry a held press into the replacement
- where: src/react/press-binding.ts:30 (strategyDefinition)
- scenario: A StrategyRegistryProvider switches the implementation under the same strategy ID between pointer down and up. Both implementations come from the same custom factory, keep the same strategy name and click affordance ID, and capture different page targets for their reduce hook. The hook source strings match, so the button accepts the old press and dispatches to the replacement's page target. The press should be invalidated when the implementation changes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: function source cannot identify captured behavior
- confidence: sure

## Distinct dynamic strategy definitions remain in memory after their providers unmount
- where: src/react/press-binding.ts:38 (strategyDefinition)
- scenario: A long-lived app opens and closes editing views whose custom strategy names include their document IDs. Using their click affordances or custom handles leaves a definition string in the module-wide map for every document. Closing the views and releasing their strategies and stores cannot reclaim those entries.
- evidence: read
- severity: low
- fix:
- size: design
- cause: strong process-wide interning without eviction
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
