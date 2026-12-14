## A throwing initial pixel-ratio callback leaves an observer installed
- where: src/pixel-ratio.ts:59 (observePixelRatio)
- scenario: A canvas host subscribes and its initial backing-store resize throws, for example while creating rendering resources. The media-query listener was already installed, so the host receives no teardown and the abandoned callback remains registered and can run again after a display change.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: subscription installed before a fallible initial callback
- confidence: sure

## Pixel-ratio observation reads browser globals from the core
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A browser consumer invokes the public core export to observe a canvas's pixel ratio. Core code reads window.devicePixelRatio and calls window.matchMedia directly from a file outside the designated DOM adapters.
- evidence: read
- severity: low
- fix: src/pixel-ratio.ts, src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser adapter resides in a core module
- confidence: sure

## A batch is interleaved with a pin even when a contiguous destination is available
- where: src/pinning.ts:72 (placeRunRespectingPins)
- scenario: Move A and B to index 0 in a five-slot destination with P pinned at index 1 and two other unpinned children. The moving items land at slots 0 and 2 with P between them, even though slots 2 and 3 can take the whole run after the requested index. The stated batch behavior is to keep the run together around a pin.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: contiguity checked in the filtered free-slot list only
- confidence: sure

## Removing a Zone's config prop erases live strategy config along with declared keys
- where: src/reconcile.ts:102 (configPatch)
- scenario: Render a stack Zone with config={{ headerSize: 28 }}, switch tabs so the store writes activeId, then omit the config prop to restore the default header size. The patcher passes undefined to updateContainerConfig and replaces the whole config. The live tab selection disappears even though it was never declared by the prop.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: absent declaration treated as a whole-config replacement
- confidence: sure

## Config reconciliation treats inherited keys as declared keys
- where: src/reconcile.ts:107 (configPatch)
- scenario: A custom strategy uses a JSON-safe config key named constructor, for example { constructor: 'square' }. On the next render the host declares {} to restore its default. The patcher sees constructor in the new object's prototype and omits the deletion, so the old setting stays in the store.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: prototype-chain membership used in a declaration diff
- confidence: sure

## Structural config equality can equate objects with different own keys
- where: src/same-config.ts:20 (sameConfig)
- scenario: A custom strategy receives a nested options dictionary loaded from JSON. Replacing JSON.parse('{"__proto__":{}}') with { compact: true } is skipped by config reconciliation. Both have one own key, but the comparison matches the old own key against the new object's inherited prototype, which also has no enumerable keys. The new compact option never arrives.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: prototype-chain membership used in structural equality
- confidence: sure

## Pin reconciliation can check the wrong parent's lock after a move
- where: src/reconcile.ts:49 (reconcilePinned)
- scenario: With notifyMs throttling enabled, reparent a pane from an unlocked container to an arrange-locked container and reconcile its declared pin before publication. Moving into such a container is allowed. Reconciliation reads the old parent from the published pane and calls setPinned, which reads the new parent and throws. The pin reconcile should skip while the current parent is locked.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: published membership read before a truth-based mutation
- confidence: sure

## A directional move can throw after resolving against a stale source parent
- where: src/move.ts:37 (resolveMove)
- scenario: In a store with notifyMs throttling, move a focused pane from P into Q, which allows incoming moves but has dragOut locked. Before publication, Shift+Right toward a pane in a third container resolves using P's permissions. Applying the fresh plan calls moveNode, which sees the pane in Q and throws. The locked move should produce no plan.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: plan validation mixes published membership with truth-based permissions
- confidence: sure

## Directional move resolution ignores lock suspension
- where: src/move.ts:39 (resolveMove)
- scenario: A host implements a forced move command by resolving and applying it inside withLocksSuspended. A move-locked pane with an otherwise legal destination produces no plan because resolveMove inspects the stored lock bits. The store would allow the same operation in that scope.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: raw lock reads bypass the store's effective permission check
- confidence: sure

## The documented directional move passes a nullable ID to a required parameter
- where: src/move.ts:19 (ResolveMoveInput)
- scenario: Paste the README's directional-move example into a strict TypeScript host. It passes store.focusedId directly as from, but focusedId can be null and ResolveMoveInput requires NodeId. The example needs to narrow the focused ID or the resolver must explicitly accept the no-focus case.
- evidence: read
- severity: low
- fix: README.md, src/guide/06-04-moving.stories.mdx
- size: line
- cause: example assumes the store always has a focused node
- confidence: sure

## The documented headless drop target returns a rect missing required z
- where: src/layout-types.ts:15 (Rect)
- scenario: Copy the README headless DragEngine example into TypeScript. The bounds callback returns x, y, w and h. DragEngine requires Rect, whose declaration now requires z despite its own optional-z comment. The example fails type checking.
- evidence: read
- severity: low
- fix: README.md, src/layout-types.ts
- size: line
- cause: example and type comment predate the required depth field
- confidence: sure

## Fast previews erase the strategy's affordance metadata type
- where: src/layout-types.ts:630 (LayoutStrategy.getDropPreview)
- scenario: A custom LayoutStrategy with a concrete affordance metadata type can read that type on the result of layout(). The same strategy's getDropPreview() returns affordances whose meta is unknown, even when it carries the same payload through both paths. A typed host sharing its affordance renderer cannot pass the preview affordances to it without a cast.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: preview return signature omits TMeta
- confidence: sure

## The aspect hint documentation tells strip users their setting is ignored
- where: src/node.ts:41 (NodeHints.aspect)
- scenario: A caller gives a horizontal strip crossAlign: 'center' and a pane with aspect: 2. Strip derives the pane's height from half its width, subject to available cross extent. The public hint docs say only justified honors aspect and strip always stretches, so a caller relying on the API docs gets a different pane height.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: hint docs omit strip's non-stretch cross alignment
- confidence: sure

## The placement contract says a strip gutter clears the fixed size it writes
- where: src/layout-types.ts:87 (LayoutItem.placement)
- scenario: Set a fixed width on a strip pane and drag its gutter. The strip writes the adjusted pixel width back into placement.size, so the pane keeps a fixed width on the next container resize. The public placement docs say that gutter clears the size and therefore imply a return to automatic sizing.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: split's size-clearing behavior attributed to strip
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

<!-- done: 14 findings, files read: 12 -->
