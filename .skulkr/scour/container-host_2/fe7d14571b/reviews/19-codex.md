## A throttle publication listener can read the layout from before the publication
- where: src/container-host/wire.ts:172 (wire)
- scenario: Hide a visible strip pane under a lifecycle dwell, then read the host's layout while the pane is still published as visible. When the dwell expires, a `throttle.published` listener sees the pane as hidden in `store.published`, but `host.layout()` still includes its old rectangle. The change handler only sets `publishedChild`, and the subscriber that consumes it runs after event delivery. The layout should reflect the already published record inside that listener.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: cache invalidation deferred until subscribers run
- confidence: sure

## A resize lock installed by one placement owner does not block a later fill proposal
- where: src/container-host/placement.ts:197 (applyPlacements)
- scenario: A custom strip affordance with two controlled children proposes a size change to the first and `{ fill: true }` to the second. Both pass initial validation. The first owner's callback locks the second child's resize axis before the second callback runs. The second owner still receives the fill change, even though the store's placement validator treats fill as a resize write and the other resize keys are checked again in this delivery loop.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: host and store disagree on which placement keys resize
- confidence: sure

## An affordance hook can commit its reorder while silently losing its placement proposal
- where: src/container-host/strategy-calls.ts:296 (dispatchAffordance)
- scenario: A custom click affordance calls the supplied `store.reorderInParent` to move a pane to the front and returns a patch to give that same pane its new explicit coordinates. The hook is allowed to reorder through the supplied store. The reorder replaces `childOrder`, so the freshness check rejects the returned patch against the pre-hook array. The outer mutation still commits the reorder by itself. A strategy that produces both changes in one dispatch should apply both together.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: post-hook freshness check uses the pre-hook child order
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 3 findings, files read: 6 -->
