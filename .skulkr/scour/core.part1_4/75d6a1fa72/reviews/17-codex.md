## A seed that always returns undefined bypasses the registry's unseeded hook check
- where: src/layout-types.ts:201 (StrategyRegistryEntry)
- scenario: Register an inferred strategy object with a stateless layout, `initialState: () => undefined`, and a `command(state: { ratios: number[] })` method that reads `state.ratios`. The object passes the seeded branch because it has a callable initializer, and the erased method signature accepts the command. The first host command receives undefined and cannot run. This initializer produces no state at all, so the registry should require the same undefined-safe hooks it requires when the initializer is absent.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: seeded branch checks function presence without excluding undefined-only returns
- confidence: sure

## A keyboard transfer can put the focused pane into a layout that does not draw it
- where: src/move.ts:258 (resolveMove)
- scenario: In a placed strip, focus a tool pane. Next to it is a container whose host uses includeChild to draw document panes only. Shift+Arrow toward a visible document in that container. The move checks that the document is shown, then trials the tool's membership and order. With no accepting-policy restriction, the tool acquires the promised slot and the move commits even though the destination host still filters it out. The keyboard gesture should refuse a destination that leaves the moved pane undisplayable.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: settlement validates the structural slot without checking the moved pane's visibility
- confidence: sure

## A headless keyboard move can lose the active drag between planning and applying
- where: src/move.ts:179 (resolveMove), src/move.ts:292 (applyMove)
- scenario: A headless host supplies a GeometrySource whose activeDrag opens an empty focusable container that its collapse policy normally holds shut. Resolve a directional move toward that pane, using the live drag from the geometry source, then use applyMove(store, plan) as in the README example. If the destination container's last host context has no drag, applyMove rechecks the occupant using the resting collapse state and discards a plan that still holds. The API should carry the drag source forward or require it consistently in both calls.
- evidence: read
- severity: low
- fix: README.md, src/guide/06-04-moving.stories.mdx
- size: design
- cause: resolution implicitly sources drag from geometry that application does not receive
- confidence: likely

## Shift+Arrow can change a grid pane's saved placement while leaving it in the same cell
- where: src/move.ts:227 (resolveMove)
- scenario: In a two-column grid, put focusable A in explicit cell (0, 0) and B in explicit cell (1, 0), with childOrder [A, B]. Shift+Right on A resolves B and commits [B, A], clearing A's cell. The grid reserves B's cell first and flows A back into (0, 0). The gesture reports a reorder and permanently drops A's cell assignment despite leaving A in exactly the same displayed spot. It should either move A to a different displayed slot or leave the order and placement alone.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: keyboard grid moves treat child order as displayed slot order
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 4 findings, files read: 6 -->
