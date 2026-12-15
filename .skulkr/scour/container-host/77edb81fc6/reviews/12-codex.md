## Content sizing misses chrome padding changes driven by an ancestor
- where: src/container-host/dom.ts:112 (observeNatural)
- scenario: A content-sized panel has a fixed-size inner measurement box and a layout-sized outer box. Toggling a density class on an ancestor changes the panel's padding while both observed box sizes stay fixed. The chrome observer watches the outer border box and the mutation observer watches only the shell's own attributes, so the cached natural extent retains the old padding until some unrelated measurement changes.
- evidence: read
- severity: medium
- size: function
- cause: observation of the wrong chrome box
- confidence: sure

## A destroyed host still delivers strategy actions
- where: src/container-host/strategy-calls.ts:169 (dispatchAffordance)
- scenario: A binding retains a desktop Close affordance callback and invokes it after destroying its host while the store and container remain mounted. The viewport is retained and dispatch still calls the strategy, which emits a close request. The destroyed check in placement commit comes after the strategy has already performed the action.
- evidence: read
- severity: medium
- size: line
- cause: missing pre-dispatch lifecycle guard
- confidence: sure

## Raising a desktop window can move a locked window with one explicit coordinate
- where: src/container-host/strategy-calls.ts:25 (holdRaisedPlacement)
- scenario: Two desktop windows have preferred sizes and occupy successive cascade slots. The second is move-locked and declares only `x` in placement. Raising the first changes the second's cascade slot. Desktop needs both coordinates to leave the cascade, but the host treats either coordinate as an explicit position and skips the hold.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/desktop/strategy.ts
- size: design
- cause: float write keys used as a position predicate
- confidence: sure

## Changing an intermediate group's lock leaves the drop preview stale
- where: src/container-host/wire.ts:170 (wire)
- scenario: Preview moving the sole child of an auto-pruning subgroup into an ancestor container, with another group between the target and the subgroup. Toggle the subgroup's destroy lock while the preview is active. The projection now should retain the subgroup and any wrappers that depended on it pruning, but the lock listener ignores the subgroup because it is neither the source, a direct child, nor an ancestor of the target. Reading the same preview again returns the cached geometry.
- evidence: read
- severity: medium
- size: function
- cause: incomplete preview dependency tracking
- confidence: sure

## A headless pointer survives teardown and reattachment
- where: src/container-host/host.ts:290 (destroy)
- scenario: A canvas binding calls `setPointer` while the mouse is over the canvas and destroys the host when it removes the canvas. When it attaches the same host to a new canvas, that canvas's first layout still receives the old pointer, even though no pointer entered it. Destroy only clears the pointer through the DOM observer teardown, which a headless binding never installed.
- evidence: read
- severity: low
- size: line
- cause: pointer reset tied to observer teardown
- confidence: sure

## A deferred controlled resize lets a locked pane change size
- where: src/container-host/placement.ts:149 (applyPlacements)
- scenario: In a 400px fill strip, start with A fixed at 100px, B resize-locked and filling 150px, and C filling 150px. Make A and B controlled and drag A's seam 20px. The strategy proposes A=120px, B held at 150px, and C=130px. The host commits C immediately. If both owners defer or decline their writes, B gets the remaining 170px despite its resize lock.
- evidence: read
- severity: medium
- size: design
- cause: dependent pane writes committed separately
- confidence: sure

## A reused pointer point suppresses layout updates
- where: src/container-host/inputs.ts:89 (setPointer)
- scenario: A canvas pointer handler keeps one point object, updates its x and y from each event, and calls `setPointer(point)` after every update. After the first rendered event, each call hits the reference equality shortcut because the host retained the caller's object. Pointer-driven placements stay cached at the first position until some other input invalidates them.
- evidence: read
- severity: medium
- size: line
- cause: cached input aliases caller-owned coordinates
- confidence: sure

## A reused natural measurement suppresses layout updates
- where: src/container-host/inputs.ts:21 (writeNatural)
- scenario: A headless binding updates a reusable size object from its content measurement and calls `setNaturalSize` after each change. A pane grows from 100px to 140px, but the previous measurement points to the same mutated object and the subpixel check sees zero difference. The cached placement stays at 100px.
- evidence: read
- severity: medium
- size: line
- cause: cached measurement aliases caller-owned dimensions
- confidence: sure

## Raising a tiled pane can turn a locked sibling into a floating pane
- where: src/container-host/strategy-calls.ts:55 (holdRaisedPlacement)
- scenario: In `floatingStrategy(stripStrategy)`, tile A and B and move-lock B. Raising A reorders the tiles, changing B's proposed position. The host calls the wrapper's float hook to hold B and writes `floating: true`. B leaves the strip and can change size or overlap A. Raising A should leave B in the tiling layer.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/floating.ts
- size: design
- cause: using a mode-changing float hook to preserve position
- confidence: sure

## Scrolling an ancestor leaves a nested host's pointer coordinates stale
- where: src/container-host/dom.ts:167 (observePointer)
- scenario: A pointer-driven container is nested inside a scrolling parent container. Keep the pointer over the nested container and scroll the parent by 40px. The parent's scroll observer refreshes only its own pointer and the child's listener is registered on the child element, where the ancestor's scroll event never arrives. The nested layout keeps the old content-relative coordinates until the pointer moves.
- evidence: read
- severity: medium
- size: function
- cause: pointer reprojection observes only local scroll
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 10 findings, files read: 10 -->
