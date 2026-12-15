## The core pixel-ratio module reads browser globals directly
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser host calls the exported observer to resize a canvas backing store → the core module reads window.devicePixelRatio and registers a MediaQueryList listener, operations assigned to a DOM adapter by the repository's core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts, src/pixel-ratio.test.ts
- size: function
- cause: browser observer implemented in a core module
- confidence: sure

## A delayed keyboard reorder can reverse the requested direction
- where: src/move.ts:176 (applyMove)
- scenario: Resolve Right for A in a horizontal [A, B, C] row, then let a host reconcile the row to [C, B, A] before applying the plan → B still occupies slot 1, so applying the plan moves A left to slot 1. The original directional plan should be refused after A crosses its destination.
- evidence: read
- severity: medium
- size: function
- cause: the deferred plan validates the destination slot only
- confidence: sure

## Applying a delayed sibling move ignores the host's current reorder policy
- where: src/move.ts:172 (applyMove)
- scenario: Resolve a sibling move while a flow container allows user ordering, then let the host switch to declared ordering before it commits the plan. Pass the same live allowsSiblingReorder resolver to applyMove → the resolver is ignored and the store reorders a container that now refuses the gesture.
- evidence: read
- severity: medium
- size: line
- cause: resolve and apply consult different permission sources
- confidence: sure

## A saved keyboard move can move a pane that has been hidden
- where: src/move.ts:176 (applyMove)
- scenario: Resolve Right for visible A, then hide A before applying the saved plan → hide leaves membership and child order in place, so the sibling reorder still fires. A cross-parent plan likewise checks the live target's focusability at line 198 but still moves the hidden source. A fresh keyboard command for hidden A cannot originate from its former focused wrapper.
- evidence: read
- severity: medium
- size: function
- cause: plan application never checks source visibility
- confidence: sure

## A keyboard reorder can commit after the destination pane is hidden
- where: src/move.ts:178 (applyMove)
- scenario: Resolve Right for A toward visible B in [A, B, C], hide B, then apply → B remains at slot 1, so A moves into the saved slot even though the destination no longer appears in keyboard navigation. Cross-parent plans already reject a directly hidden destination.
- evidence: read
- severity: medium
- size: line
- cause: reorder validates occupant identity and pinning only
- confidence: sure

## Layout reducers lose their strategy's affordance metadata type
- where: src/layout-types.ts:591 (LayoutStrategy.reduce)
- scenario: A custom LayoutStrategy parameterizes TMeta as { side: 'start' | 'end' }, emits a handle carrying that field, and reads context.affordance?.meta?.side in its reducer → TypeScript rejects the read because reduce widens the metadata to unknown, although ContainerHost passes that strategy's own handle and dispatchAffordance retains TMeta.
- evidence: read
- severity: low
- size: line
- cause: reducer context omits the affordance generic
- confidence: sure

## A delayed sibling move still skips a pin that has been released
- where: src/move.ts:178 (applyMove)
- scenario: In [A, B, C], pin B at slot 1 and resolve Right from A → the plan skips B and records C at slot 2. Unpin B and apply the plan → A moves all the way to slot 2 even though a fresh plan would use slot 1. The README promises that a pin change affecting the planned insertion index invalidates the plan.
- evidence: read
- severity: medium
- size: design
- cause: sibling plans discard the original navigation target used for pin routing
- confidence: sure

## NodeHints tells justified-layout callers that their aspect hint is ignored
- where: src/node.ts:56 (NodeHints.turn)
- scenario: A caller supplies hints.aspect = 2 and a measured size of 100×100 to justifiedStrategy, expecting the square measured ratio from the turn documentation → the explicit ratio wins and the pane is laid out at 2:1. The aspect field's own documentation and justifiedStrategy both describe the opposite precedence.
- evidence: read
- severity: low
- size: line
- cause: turn documentation groups justified with strategies that ignore aspect
- confidence: sure

## LayoutItem documents valid direct measurements as unavailable
- where: src/layout-types.ts:86 (LayoutItem.natural)
- scenario: A headless caller passes shelf, column, or justified items with measured dimensions and no sizing hint, as the direct strategy APIs allow → the strategies use those measurements, while the type documentation says natural is present only when hints.sizing asked for it. A custom strategy following that restriction would ignore valid measured input.
- evidence: read
- severity: low
- size: line
- cause: adapter measurement rules stated as the strategy input contract
- confidence: sure

## Move resolution offers a transfer its controlled-order check will refuse
- where: src/move.ts:73 (resolveMove)
- scenario: Resolve an arrow transfer for the last tab of an autoPrune stack into a different root while the stack's parent has a controlled child order. Pass the live orderControlFor resolver, as FocusProvider does → resolveMove offers a plan, then applyMove refuses because pruning would rewrite that controlled ancestor. Menu callers are told to use resolution for enablement, and FocusProvider consumes the key for an operation that will never run.
- evidence: read
- severity: medium
- size: function
- cause: controlled departure is checked only during application
- confidence: sure

## A delayed plan can move a replacement pane that reused the source id
- where: src/move.ts:176 (applyMove)
- scenario: Resolve a move of A from one zone toward a pane in another zone. Before applying it, close A and register a fresh pane using A's id in its old zone, as when reopening a document → the replacement matches the saved id and parent and is transferred even though the original pane was destroyed. The same id-only check applies to sibling plans.
- evidence: read
- severity: low
- size: design
- cause: plans retain identifiers without the source node's lifecycle identity
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 11 findings, files read: 12 -->
