## Nested pagers can suppress a stack's dropped-tab activation
- where: src/focus/arrangement.ts:54 (arrangementOf)
- scenario: Use pageStrategy(pageStrategy(stackStrategy)) with an outer flowed page, default mode on the inner pager, and show: 'dropped' on the stack. Move a visible tab carrying placement.page: 1 from an assigned desktop into the container while the outer page state is 0. The two flowed layouts ignore its old assignment, but arrangementOf treats the inner pager as assigned and filters the arrival out. selectArrival then skips the requested activation.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: wrapper traversal bypasses the pager's effective inner options
- confidence: sure

## A reorder batch reconstructs its starting positions with later cell assignments
- where: src/focus/announcer.ts:279 (bindAnnouncer)
- scenario: In a three-column grid ordered B, A, C, focus A and give B an out-of-range explicit cell, so A is first of two shown panes. In one store transaction reorder C to index 1, then B to index 2. B's reorder releases its cell, and the final visible order is C, A, B. The announcer retains only C's event and uses B's final placement in the original B, A, C order. It reconstructs A as already second of three and suppresses the announcement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first reorder event preserves only its own placement changes
- confidence: sure

## Navigation loses the drag from a headless renderer's last layout
- where: src/focus/strategy-visibility.ts:64 (HeadlessInputs)
- scenario: A canvas host passes an active drag to runStrategyForContainer to open an empty strip pane and supplies the resulting rectangles through GeometrySource.rectOf. With no host attachment or optional GeometrySource.activeDrag override, navigation reruns the recorded strip at rest and excludes the pane that the canvas is drawing open. The mounted host path can reuse its drag without that override.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/focus/navigable.ts, src/focus/resolve.ts
- size: function
- cause: recorded layout context omits drag
- confidence: sure

## An unhosted built-in grid admits stale rectangles for cells it rejects
- where: src/focus/strategy-visibility.ts:165 (hasCurrentFocusLayout)
- scenario: A custom renderer supplies cached rectOf measurements for a grid using the built-in grid ID without a ContainerHost or a supplied strategy registry. After a placement edit gives B the same explicit cell as A, shownChildren excludes B even without a viewport. Navigation computes that set, marks it nonauthoritative, and can still move focus to B using its old rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: authority check ignores viewport-independent grid exclusions
- confidence: sure

## Succession projects the wrong departure hook when two hosts share a container
- where: src/focus/strategy-visibility.ts:359 (shownChildren)
- scenario: Mount two ContainerHosts on one container, with strategies under the same registry key and a shared stored state. Give the first host's departure hook a state update that keeps B visible, and let the second host's layout read that state but give its departure hook an update that instead shows C. Close focused A. Focus projection calls the most recently attached host's hook and can select C. The store's participant dispatch commits the first attached host's hook, leaving B visible and C focused offscreen.
- evidence: read
- severity: medium
- fix: src/store/participants.ts, src/container-host/wire.ts
- size: design
- cause: focus simulation and commit select departure participants differently
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 10 -->
