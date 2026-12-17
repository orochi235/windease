## Focus projection ignores the state supplied by a headless renderer
- where: src/focus/strategy-visibility.ts:399 (shownChildren)
- scenario: A canvas host uses the documented caller-managed state of runStrategyForContainer to render page 1 without storing that state on the container. Focus projection remembers the strategy and viewport, then reruns the pager with persisted or initial state for page 0. Navigation can reject a measured pane on page 1, and succession can choose a pane from page 0.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless registration drops caller-managed state
- confidence: sure

## Headless focus projection drops the renderer's child filter
- where: src/focus/strategy-visibility.ts:342 (shownChildren)
- scenario: A headless renderer runs a one-slot strip with children Editor, Inspector, and Notes and uses includeChild to omit Inspector. After Editor is hidden, the renderer places Notes. Succession reruns layout with Inspector included, chooses Inspector, and leaves focus on an undrawn pane.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless registration drops layout inputs
- confidence: sure

## Navigation rejects drag-opened rails when only the attached host reports the drag
- where: src/focus/strategy-visibility.ts:359 (shownChildren)
- scenario: A ContainerHost sets a drag that expands an empty strip tray from a collapsed rail to a usable pane. A rectangle-only GeometrySource returns the expanded placement but supplies no activeDrag method. Projection uses the host drag for sizing yet omits the drag-open exception when filtering the placement's collapsed flag, so canNavigateTo rejects it. Reporting the same drag through GeometrySource admits the pane.
- evidence: read
- severity: medium
- size: line
- cause: drag exception checks the override instead of the resolved drag
- confidence: sure

## A throwing child filter escapes directional navigation before its fallback
- where: src/focus/resolve.ts:136 (builtinResolve)
- scenario: A host attaches a strategy with navigate and an includeChild predicate that throws when an application record is missing, as in the succession regression test. Pressing an arrow calls the predicate while building the hook's items, before the try block. Resolution throws without attempting geometry.
- evidence: read
- severity: medium
- size: function
- cause: item projection sits outside the strategy fallback guard
- confidence: sure

## A strategy override can be validated against a different layout strategy
- where: src/focus/resolve.ts:130 (builtinResolve)
- scenario: A custom host supplies a strategy under the stack ID via ResolveInput.strategies. Its layout shows two siblings and navigate selects the second. Without a ContainerHost or a remembered headless layout, eligibility still consults the built-in stack, which withholds the second sibling. The supplied hook's answer is rejected despite usable geometry from the supplied strategy.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/strategy-visibility.ts
- size: design
- cause: explicit strategy registry is used for the hook but omitted from eligibility
- confidence: sure

## An atomic reorder that restores the original position is announced as a move
- where: src/focus/announcer.ts:234 (bindAnnouncer)
- scenario: With Editor focused at position 1 of 3, reorder it to position 3 and back to position 1 inside one store.transact callback. The first event compares the initial order with the final order and stays silent. The second compares the intermediate order with the final order and says Editor moved to position 1 of 3, although the committed layout never changed Editor's position.
- evidence: read
- severity: low
- size: design
- cause: reorder events compare intermediate snapshots with committed state individually
- confidence: sure

## Moving an unfocused pane and then focusing it in one transaction announces a relocation
- where: src/focus/announcer.ts:214 (bindAnnouncer)
- scenario: Focus is in Editor. In one transaction, move an unfocused Search pane to Sidebar and then call focusNode(Search). The move listener sees the final focus on Search and announces that Search moved. The move happened while focus was outside Search, so only the normal presentation of the new focus should speak.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: deferred move events infer focus at mutation time from committed focus
- confidence: sure

## A failed departure hook discards the visibility check used for succession
- where: src/focus/strategy-visibility.ts:408 (shownChildren)
- scenario: A ContainerHost strategy uses persisted state and places Notes while withholding Inspector, the next sibling after Editor. Its depart hook throws when Editor is removed. The actual host retains the prior state and still withholds Inspector after the removal, but the projected hook throw skips layout and turns visibility into unknown. Closing Editor can therefore focus Inspector.
- evidence: read
- severity: medium
- size: function
- cause: projected departure and layout share one failure handler
- confidence: sure

## Rolling back a headless strategy swap loses the previous focus projection
- where: src/focus/strategy-visibility.ts:101 (noteHeadlessStrategy)
- scenario: A headless host renders a pager, then within store.transact switches the container to a different strategy, computes its layout, and throws to abort the operation. The original strategy installation is restored, but the focus registration was overwritten on the shared lifecycle key. The replacement registration now fails its installation check and the original pager's projection is missing, so navigation can accept measured panes the restored layout withholds.
- evidence: read
- severity: low
- fix: src/run-strategy.ts, src/store/container.ts
- size: design
- cause: speculative registration overwrites the committed cache entry
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 9 findings, files read: 9 -->
