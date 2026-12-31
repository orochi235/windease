## Naming a hidden tab erases its previous visit from recent fallback
- where: src/store/container.ts:69 (shownTab)
- scenario: In a stack with fallback 'recent', visit D, B, then A. Hide the inactive B, write activeId B, then select visible C. A stays drawn until C replaces it, but the config write treats hidden B as shown and removes B's previous visit. Show B while C is selected, hide inactive A, then hide C. Fallback selects D instead of B, the most recently shown eligible tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Selecting a configured ID bypasses lifecycle and stack admission checks in the history calculation.
- confidence: sure

## Pager navigation drops visits from a stack’s recent fallback
- where: src/store/container.ts:299 (setContainerState)
- scenario: Put A on page 0 and B, C, D in that order on page 1 of an assigned pageStrategy(stackStrategy) with fallback 'recent'. Select D, then A. Use the pager's next and prev commands so page 1 displays B before returning to A. Select C and hide it. The stack falls back to D, although B was the last eligible tab shown on page 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Page commands change container state without recording the tab the old page showed.
- confidence: sure

## Recorded strategy-change events lose the outgoing container record
- where: src/store/events.ts:315 (carryEventContext)
- scenario: Record container.strategyChanged with the repository’s recordEvents helper, change a container from strip to stack, and pass the recorded payload to beforeStrategyChange. The helper returns undefined for the recorded payload even though it returns the original strip record for the live payload. This prevents assertions on the outgoing record using the event recorder.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The event copy omits the strategyOrigins context map.
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
<!-- done: 3 findings, files read: 6 -->
