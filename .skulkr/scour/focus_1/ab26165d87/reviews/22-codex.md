## A moved pane outside the focus scope is still announced
- where: src/focus/announcer.ts:224 (bindAnnouncer)
- scenario: Bind an announcer with a GeometrySource whose isInFocusScope rejects panes in a second host. Move the focused Editor from the first host into a visible container in the second without changing model focus. reachableArrivals excludes Editor, but the announcer still says “Editor moved to …” because it uses that result only for the ordinal. A reorder of the out-of-scope Editor is silent through the same binding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scope check only filters the ordinal
- confidence: sure

## A move triggered inside an announcement can be announced twice
- where: src/focus/announcer.ts:209 (bindAnnouncer)
- scenario: Focus Editor, move it into Group, then move Group to Final in the same synchronous burst, as in the queued-callback test. Have the adapter's callback for “Editor moved to Group” synchronously move Group to Third. The old ready batch reads Group's new parent and announces Third. The move listener has also queued a new batch for Group, which announces Third again. The adapter should hear a single report for Group's settled move.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a drained batch reads moves already queued for the next batch
- confidence: sure

## Tab selection can stay on the wrong page when two views instantiate equivalent pagers
- where: src/focus/arrangement.ts:401 (pageStateFor)
- scenario: Mount two ContainerHosts for a flowed pageStrategy(stackStrategy) with two tabs. Give the second host its own separately constructed pageStrategy(stackStrategy) under the same strategy ID and filter it to the first tab. With the filtered host as the default, call setActiveChild for the second tab. includesTab accepts it through the first host, but pageStateFor rejects that host by object identity, paginates the filtered list without the second tab, and leaves the page on the first tab. The first host should turn to the selected tab's page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback requires the same strategy object across registries
- confidence: sure

## Tab selection paginates with the pointer in the wrong coordinate space
- where: src/focus/arrangement.ts:449 (pageStateFor)
- scenario: Host four tabs in a flowed pager with a 20px top bar and a pointer-aware stack layout that fits two tabs if the pointer's body-local y is below 20px, and one otherwise. At a pager-local y of 30px, the pager groups the first two tabs on page 0 and the last two on page 1 using a body-local y of 10px. setActiveChild for the second tab paginates using 30px, selects page 1, and leaves the requested tab off screen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrapper pointer transforms omitted during page selection
- confidence: sure

## Cycling can change order after a manual raise while waiting for geometry
- where: src/focus/resolve.ts:168 (cycleOrder)
- scenario: Use an ordinary headless host with supplied geometry for three free-position panes and no ContainerHost viewport. Manually raise the leftmost pane so the store puts it last in childOrder, retaining its coordinates, and mark the pre-raise rectangles stale until the next draw. Cycling in that interval follows the changed stacking order because cyclePlacements has no viewport and the fallback restores creation order only for configured auto-raise. A manual raise should preserve the traversal order too.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale fallback detects only configured raises
- confidence: likely

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 5 findings, files read: 8 -->
