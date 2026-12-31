## A typed unseeded strategy can require state at runtime
- where: src/layout-types.ts:743 (LayoutStrategyHooks.layout)
- scenario: A custom pane layout declares `LayoutStrategy<Ratios | undefined>` and reuses a layout method whose input requires `state: Ratios` and reads `state.ratios`. The method signature is bivariant, so assigning the narrower method to the declared strategy type succeeds. Registration then checks the widened signature, accepts it without `initialState`, and the first host layout calls it with `undefined` and throws. The declaration should reject a hook that cannot handle its declared state. This uses no mismatched seed and the strategy is explicitly typed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: method bivariance hides narrower state parameters before registration
- confidence: sure

## The departure hook promises calls for children whose departure the host skips
- where: src/layout-types.ts:845 (LayoutStrategyHooks.depart)
- scenario: A custom headless strategy uses an initial state and registers `depart` to remove a departing child's entry. After the first layout, move that child out before any gesture or command persists state. The hook documentation says it runs synchronously while the host is attached, but both `departureLayout` and `depart` skip when `container.state` is undefined. A strategy author following the contract cannot rely on `depart` running in this ordinary call order. The declaration should describe the persisted-state requirement or the host should call the hook with the seeded state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undocumented persisted-state gate
- confidence: sure

## The placement contract describes proportional seam edits as pixel writes
- where: src/layout-types.ts:132 (LayoutItem.placement)
- scenario: Set up the README's proportional strip with navigation, editor, and inspector shares of 0.2, 0.5, and 0.3, then drag a seam while both panes stay above zero. The placement documentation says the strip writes the adjusted pixel size to `placement.size`. The drag path instead writes updated shares for proportional panes. A consumer following this contract and persisting only `size` loses the resize on reload.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed-pixel documentation omits proportional writes
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 3 findings, files read: 5 -->
