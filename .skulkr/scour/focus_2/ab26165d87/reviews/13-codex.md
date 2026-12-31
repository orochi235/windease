## A long-lived pane accumulates headless measurement entries for retired parents
- where: src/focus/strategy-visibility.ts:411 (noteHeadlessStrategy)
- scenario: A headless workspace repeatedly moves the same content-sized pane into a new temporary container, draws it with runStrategyForContainer and a natural measurement, and removes the empty old container. Each draw retains a new parent ID and WeakRef in the same live pane's reverse index. Collecting the measurement or its parent does not remove that entry. Both retained keys and the later unregister scan grow with the total number of retired containers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: weak measurement values with unreclaimed parent keys
- confidence: sure

## Directional navigation can take its inputs from an unmeasured second view
- where: src/focus/strategy-visibility.ts:101 (navigationHost)
- scenario: Attach two ContainerHosts for the same row using the same registry, with the first already measured and the second still waiting for its viewport. Call resolveNavigation with that registry and geometry from the drawn row, leaving sourceHost unspecified. The registry match picks the newer unmeasured host, so the strategy's navigate hook loses the viewport and can fall back to a different geometric target. Omitting the optional registry uses the measured host and gives the hook its viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registry matching bypasses measured-host preference
- confidence: sure

## A newly attached host overrides the old headless layout in a reorder comparison
- where: src/focus/strategy-visibility.ts:759 (focusLayoutInputs)
- scenario: A headless stack shows only the focused editor, which is second in childOrder. In one transaction switch the container to a strip limited to one item, attach and measure a host whose registry contains only the strip, and reorder the editor to the first slot. The editor is the only visible peer both before and after. The historical projection nevertheless uses the new host, which cannot resolve the outgoing stack, so the announcer compares an empty old peer list with the editor and announces a position change.
- evidence: read
- severity: low
- fix: src/showing.ts
- size: function
- cause: live host selection takes precedence over an explicitly retired renderer
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 4 -->
