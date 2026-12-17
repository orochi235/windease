## Config equality silently drops changes to Map and Set options
- where: src/same-config.ts:24 (sameConfig)
- scenario: A custom strategy accepts an options bag with a `Map<NodeId, number>` for pane widths. The host replaces `{ widths: new Map([[a, 120]]) }` with `{ widths: new Map([[a, 240]]) }`. Both maps pass `isRecord` and have zero enumerable string keys, so reconciliation skips the update and the strategy still reads 120. The new width should reach the strategy. The config surface accepts `unknown` and already handles built-in object values such as Date and RegExp.
- evidence: read
- severity: medium
- size: function
- cause: enumerable-key comparison treats opaque containers as empty records
- confidence: sure

## Pixel ratio observation reads browser globals from a core file
- where: src/pixel-ratio.ts:21 (observePixelRatio)
- scenario: A canvas host subscribes for backing-store sizing. Browser calls read `window.devicePixelRatio` and register a `window.matchMedia` listener in `src/pixel-ratio.ts`, outside the React and `*-dom.ts` adapter boundary. The browser operations belong in the DOM adapter entry point.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts, src/pixel-ratio.test.ts
- size: function
- cause: browser subscription lives in a core module
- confidence: sure

## Switching from nested to flat wrapper options discards live grid tracks
- where: src/reconcile.ts:157 (configPatch)
- scenario: Declare desktop's inner grid with `{ inner: { tracks: { rows: [80, 80] }, resizable: true } }`. Resize a column so the live inner tracks also contain `cols`. Switch the declaration to flat `{ tracks: { rows: [80, 80] }, resizable: true }`. The removal of `inner` checks ownership at the whole `tracks` key and drops the gesture-written columns, resetting the grid widths. The declared rows should be kept while the independently written columns carry over.
- evidence: read
- severity: medium
- size: function
- cause: migration from nested to flat options checks ownership only at the top level
- confidence: sure

## A stateful layout can typecheck without an initializer and throw on its first layout
- where: src/layout-types.ts:539 (LayoutStrategy)
- scenario: Register a `LayoutStrategy<{ widths: number[] }>` whose `layout` reads `state.widths`, then mount a container using it without persisted state. The declaration permits omitting `initialState`, and `ContainerHost.compute` passes undefined on first layout. The API should require an initializer when state excludes undefined, or type the uninitialized input as possibly undefined.
- evidence: read
- severity: medium
- size: design
- cause: optional initializer with a required concrete state parameter
- confidence: sure

## Directional move resolution can advertise a tab that its stack has already replaced
- where: src/move.ts:142 (resolveMove)
- scenario: A headless keyboard host supplies the last layout's geometry. The target stack switches from tab C to D just before a directional move toward C. C still has a measured rect in that geometry and is lifecycle-visible. With unchanged membership and order the resolver returns a plan, while `applyMove` checks the live stack selection and refuses the move. Resolution should reject the unavailable target before the host displays or acts on the plan.
- evidence: read
- severity: medium
- size: function
- cause: resolution and application use different strategy visibility checks
- confidence: sure

## A saved directional move can move a replacement pane that reused the source ID
- where: src/move.ts:228 (applyMove)
- scenario: Resolve a move for an editor, then close it while the host is displaying the proposed move. Reopen that editor with the same stable ID in its original parent and slot before confirming. If the original destination is still present, the plan moves the newly registered editor, even though the node the user selected was destroyed. A saved plan should expire when its source registration ends.
- evidence: read
- severity: medium
- size: design
- cause: plan identifies a node by reusable ID and position alone
- confidence: sure

## Removing a pager's declared inner options moves live options into an unread bag
- where: src/reconcile.ts:157 (configPatch)
- scenario: A pager wraps a resizable grid with `{ inner: { resizable: true } }`. A column drag creates `inner.tracks`. The host removes `inner` from its declaration. The reconciler moves the live tracks to the outer config, but `pageStrategy` reads the grid's options only from `inner`, so the resized columns revert. The gesture-written tracks should stay nested when the wrapper requires nested options.
- evidence: read
- severity: medium
- size: function
- cause: assumes dropping `inner` always switches the strategy to flat options
- confidence: sure

## The public lifecycle capability allows destroying a registered node without unregistering it
- where: src/node.ts:96 (LifecycleCap)
- scenario: A host follows the documented live machine `send` API and sends `destroy` to a registered container, even one containing a child with `lock.destroy`. The lifecycle enters its terminal state and the store observer reports the transition, but the container remains registered with its children still attached. Subsequent `showNode` cannot recover the container. Destruction of a registered node should go through the store operation that validates locks and updates the tree.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/fsm.ts
- size: design
- cause: raw lifecycle transitions are exposed without store admission or structural cleanup
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 8 findings, files read: 13 -->
