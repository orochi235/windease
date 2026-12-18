## A renamed desktop strategy raises windows by reordering them
- where: src/focus/arrangement.ts:27 (desktopArrangement)
- scenario: Register a desktop strategy as `{ ...desktopStrategy(), name: 'workspace' }`, then raise a window. The desktop marker still carries the original name, so hasDesktopLayout rejects the strategy. The store takes the child-order raise path and leaves the window's paint rank untouched. An overlapping window with a higher saved rank remains on top. Reordering can also shift the cascade positions of windows without explicit coordinates.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: desktop identity is tied to its mutable diagnostic name
- confidence: sure

## A desktop nested under floating takes over raise for the outer floating panes
- where: src/focus/arrangement.ts:37 (desktopArrangement)
- scenario: Use floatingStrategy(desktopStrategy()) with two overlapping, normally layered panes marked floating and with preferred sizes. Raise the lower floating pane. The arrangement walks through the floating wrapper's tile filter and reports the inner desktop for the outer pane too. The store changes its rank, but the floating renderer determines its paint depth from child order, so the requested pane remains covered.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: desktop lookup discards wrapper item ownership
- confidence: sure

## An unrendered headless strategy hint overrides an explicit navigation registry
- where: src/focus/strategy-visibility.ts:142 (focusLayoutInputs)
- scenario: A headless drag engine records a strategy-only hint for a container using its own registry. With no mounted host or recorded headless layout, call resolveNavigation with a registry that supplies another strategy under that same id. The hinted strategy's navigate hook can refuse the move or choose another pane before the explicitly supplied strategy is consulted. layoutStrategyFor already lets a supplied lookup supersede a strategy-only hint in the same situation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a strategy-only note has the same priority as a rendered headless layout
- confidence: sure

## Moving into a branch revealed at commit can lose the move announcement
- where: src/focus/announcer.ts:169 (bindAnnouncer)
- scenario: Move the focused pane from a root into a group on an inactive stack tab, and select that tab in the same store transaction. The final strategy projection shows the group, but a geometry source still reporting the last rendered frame returns isPlaced(group) false until its renderer redraws. The deferred move is discarded by shownBranch even though the final branch is open. The code only compensates for stale placement of children after passing that ancestor check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale ancestor placement vetoes a newly shown destination
- confidence: likely

## A second view of a container can veto navigation in its first view
- where: src/focus/strategy-visibility.ts:60 (focusHost), src/focus/navigable.ts:64 (isOpenPane)
- scenario: Mount two ContainerHosts for the same container, with the first showing A and B and the second filtering B out through includeChild. Run next from A with the first view's geometry, which measures B and marks it placed. The focus projection uses the last registered host, takes its omission of B as authoritative, and refuses navigation to B in the first view. Store landing explicitly supports multiple views with independent child filters.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts, src/focus/types.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: focus projection picks one global host per container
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
