## A departure hook can move a new wrapper out of the target slot and the wrap still commits
- where: src/store/wrap.ts:494 (assertWrapIntact)
- scenario: Put source A in a hosted container and target B in a different root row. Have the source strategy's depart hook move the requested wrapper ID to a third root row when A leaves. Call splitInto with A on the end edge, so B is already in the wrapper when the hook runs. Both original panes finish in the same wrapper, so the check passes even though the wrapper has left B's parent. Slot restoration returns early and the operation commits with B moved into the third row. The wrap should refuse and roll back when its replacement leaves the parent whose slot it is meant to take.
- evidence: read
- severity: medium
- size: function
- cause: wrapper identity checked without its parent
- confidence: sure

## Creating a wrapped stack overwrites its explicitly configured active tab
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: Register pageStrategy(stackStrategy) under the name stack using StoreOptions.strategies. Stack visible A onto visible B with config { inner: { activeId: B } }, with both on the default page. The new stack initially gets the supplied inner config, but the explicit selection check only reads the outer activeId. The final showArrival writes A into inner.activeId, replacing B. A plain stack honors the equivalent explicit selection of B.
- evidence: read
- severity: medium
- size: function
- cause: explicit selection read from the outer config
- confidence: sure

## A resize lock can refuse a stack wrap that keeps the source window's size
- where: src/store/wrap.ts:177 (stackNodes)
- scenario: Use the desktopStrategy(stackStrategy) registration from DragEngine.dock-safety.test.ts, with an icon as the onto-pane and an ordinary floating window as the source. First use floatNode with a size to float the source into its desktop, then set lock.resize on it. The new desktop-backed stack would keep the source as a window, so prepareWrapDock would leave its float size and metadata alone. The unconditional assertFloatWrapPlacement instead checks a hypothetical restoration of the pane's former preferredSize and throws LockedError. The resize lock should allow this wrap because the source's size is carried through unchanged.
- evidence: read
- severity: medium
- size: function
- cause: float cleanup validated before deciding whether to dock
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 4 -->
