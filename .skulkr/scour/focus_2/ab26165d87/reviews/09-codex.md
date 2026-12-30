## Move announcements can omit a pane reopened from a tiny or collapsed box
- where: src/focus/revealed.ts:131 (undrawnGeometry)
- scenario: A canvas host supplies undated geometry for a destination using a custom strategy without a shownChildren hook or a recorded viewport. Existing pane B has a 4 px-wide box and isPlaced(B) is true. In one transaction switch the destination to a two-column grid and move focused pane A into its second slot. The new grid accepts both panes, but the old unknown answer checks only isPlaced. B's stale 4 px box still excludes it from the destination peers, so the announcement counts A as the first of one instead of the second of two.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete geometry check for unknown prior visibility
- confidence: likely

## Visibility checks invalidate every cached drop trial when a container has two drawing hosts
- where: src/focus/strategy-visibility.ts:365 (recordLayoutSource)
- scenario: Attach two ContainerHosts to the same container, such as a main view and a second view, and drag a pane where the trial checks that container's visibility. showing.ts visits the hosts oldest first and focusLayoutInputs records the oldest host under source:<id>. The check compares it with focusHost, which returns the newest host, and the new host's registration of the same dependency key is ignored. Every cache validation fails even with both hosts and their inputs unchanged, so steady pointer movement repeats the trial instead of reusing it.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: per-host read validated against the newest host
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 2 findings, files read: 4 -->
