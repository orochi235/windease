## Pixel-ratio observation reads browser globals from the core module
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host subscribes to pixel-ratio changes in a browser → the core module reads window.devicePixelRatio and installs a window.matchMedia listener. The browser-facing observer belongs in a DOM adapter under the repository boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser observation lives outside a DOM adapter
- confidence: sure

## Saved sibling moves still run after the selected neighbor is hidden
- where: src/move.ts:175 (applyMove)
- scenario: Resolve moving A right toward visible B in [A, B, C], then hide B before applying the saved plan → B still occupies index 1, so applying changes the order to [B, A, C] against a target the user can no longer see. The corresponding saved cross-parent move checks that its navigation target is still focusable and refuses.
- evidence: read
- severity: medium
- fix: Same file
- size: function
- cause: reorder plan validates the slot but drops navigation-target visibility
- confidence: sure

## A saved sibling move can run in the opposite direction
- where: src/move.ts:175 (applyMove)
- scenario: Resolve moving A right toward B in [A, B, C]. A host sets the order to [C, B, A] before applying the plan → B still occupies index 1, so A moves left to [C, A, B]. The saved rightward move should be invalidated when A has crossed the destination.
- evidence: read
- severity: medium
- fix: Same file
- size: function
- cause: saved reorder drops the source position relative to its target
- confidence: sure

## Applying a saved sibling move ignores the current host reorder policy
- where: src/move.ts:172 (applyMove)
- scenario: A binding previews a CSS-flow keyboard reorder while its allowsSiblingReorder callback returns true, switches to declarative ordering, then applies the saved plan with the same callback now returning false → the store order still changes. A fresh resolution with the current policy refuses the move.
- evidence: read
- severity: medium
- fix: Same file
- size: line
- cause: applyMove drops allowsSiblingReorder from its accepted options
- confidence: sure

## Resolution offers a transfer that its controlled-departure check will refuse
- where: src/move.ts:135 (resolveMove)
- scenario: A tab is the only child of an autoPrune group whose parent has a controlled child order. Resolve a keyboard transfer to a different root → resolveMove returns a destination for the host to preview, but applyMove with the same orderControlFor refuses because pruning would remove the group from the controlled order.
- evidence: read
- severity: low
- fix: Same file
- size: line
- cause: resolveMove drops orderControlFor and checks only destination acceptance
- confidence: sure

## Config equality treats different regular expressions as the same value
- where: src/same-config.ts:21 (sameConfig)
- scenario: A custom strategy uses a regular expression in a config object to choose which item IDs to place. The host changes the filter from /^active/ to /^archived/ through updateContainerConfig or a preset config prop → both expressions have zero enumerable keys and compare equal, so the old filter stays in effect.
- evidence: read
- severity: low
- fix: Same file
- size: function
- cause: arbitrary objects are compared as enumerable record bags
- confidence: sure

## Saved sibling reorders miss a pin change on the original navigation target
- where: src/move.ts:132 (resolveMove)
- scenario: In [A, B, C], pin B at index 1 and resolve moving A right toward B. The saved plan routes A to index 2 and remembers C. Unpin B before applying it → C is still unpinned at index 2, so the saved plan moves A past both panes to [B, C, A]. The current rightward move resolves to index 1, and the public contract says a plan should be refused if a pin changes the planned insertion index.
- evidence: read
- severity: medium
- fix: Same file
- size: function
- cause: sibling plans remember only the routed slot and lose the pin-routing anchor
- confidence: sure

## NodeHints tells callers that justified layout ignores explicit aspect ratios
- where: src/node.ts:56 (NodeHints.turn)
- scenario: Give a justified item preferredSize { w: 200, h: 100 } and aspect 1 → justified lays it out square because it reads aspect before preferredSize. The turn documentation says justified ignores aspect, contradicting the behavior and the documentation on NodeHints.aspect.
- evidence: read
- severity: low
- fix: Same file
- size: line
- cause: rotation documentation conflates turn support with aspect support
- confidence: sure

## The documented transit graph omits the transition used by every reparent
- where: src/machines/transit.ts:16 (createTransitMachine)
- scenario: A consumer uses the README's transit graph to handle a move in a transition subscriber → moveNode emits claiming with previous state releasing, an edge missing from the graph. The diagram should include beginClaim from releasing so consumers can handle the actual sequence.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: transit diagram omits the release-to-claim edge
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

<!-- done: 9 findings, files read: 12 -->
