## Touch reorder grips only get a touch-action-compatible box when the tag is a span
- where: src/react/styles.css:137 (claim grip rule)
- scenario: In a scrolling touch list with reorder: 'handle', mark an ordinary inline <strong data-windease-handle> as the grip. It starts mouse drags, but touch-action does not apply to a non-replaced inline box, so the browser can scroll and cancel the touch drag. The documented grip attribute should work on this element just as it works on a span.
- evidence: read
- severity: medium
- size: line
- cause: inline-box correction limited to span
- confidence: sure

## Ref bindings can miss the first element when a descendant reveals it
- where: src/react/useContainerLayout.ts:114 (useElementBinding)
- scenario: A component calls useContainerLayout with a viewport ref and renders a child that initially returns null, then reveals a div on its own state update. The hook's layout effect first sees null and creates no observer. The child's update leaves the hook component untouched, so the viewport stays null until some unrelated update. A zero-size placeholder can also fail to wake the hook when it is replaced, since detaching it leaves its observed size at zero.
- evidence: read
- severity: medium
- size: design
- cause: ref changes detected by observing the previous element
- confidence: sure

## Recovering a retained container Panel can try to promote a missing record
- where: src/react/useNodeBinding.ts:300 (useNodeBinding)
- scenario: Keep a Panel with a container prop mounted as a sibling of the Zone named by its explicit parentId, then remove that Zone while leaving the Panel in JSX. Zone teardown cascades the Panel record and queues recovery until that Zone returns. The Panel's insertion effect still sees its old owner in scope.mounted and calls prepareContainer because the missing record has no container. Panel's prepareContainer calls ensureContainer on the missing id. A retained container Panel should wait for replacement like a retained leaf Panel does.
- evidence: read
- severity: medium
- size: line
- cause: promotion checks owner entry without checking the live record
- confidence: sure

## A child waiting for a locked Panel promotion misses an imperative promotion
- where: src/react/useNodeBinding.ts:199 (useNodeBinding)
- scenario: Give an existing arrange-locked Panel a container prop and mount a child Panel in the same update. The parent defers promotion and the child waits. A later store.ensureContainer(parent, 'strip', {}, { force: true }) creates the container, but only recovery waiters subscribe to container.added. The parent's next render sees an existing capability and skips the branch that wakes waiting children. The child stays unregistered despite the now-valid parent.
- evidence: read
- severity: medium
- size: function
- cause: initial parent waiters only hear JSX-driven promotion
- confidence: sure

## Initial fitting can paint at identity before the host subscription takes effect
- where: src/react/useContainerLayout.ts:210 (useDropContainerLayout)
- scenario: Mount a Container with a 1200px designed viewport, fit="width" and a 600px frame. The first render reads scale 1, so the frame reserves the full designed height. The layout effect measures and writes scale 0.5 to a still-detached host, which suppresses notification. The host attachment and external-store subscription happen in passive effects, so a browser that paints before those effects can show the unscaled frame, contrary to the first-paint contract of useViewBinding.
- evidence: read
- severity: medium
- size: function
- cause: layout-phase fit publishes through a passive-phase host
- confidence: likely

## Logical margin overrides still trigger overflow-origin scrolling
- where: src/react/useContainerLayout.ts:494 (scrollExtentStyle)
- scenario: Give an LTR scrolling desktop style={{ marginInlineStart: 48 }} and drag a window to x=-100. The merged logical margin can override the generated physical left margin in CSS, but useOverflowOrigin still scrolls by the generated 100px. The container origin jumps even though the actual margin stays at 48px. The physical marginLeft equivalent already skips the correction.
- evidence: read
- severity: medium
- size: function
- cause: origin compensation only recognizes physical margin overrides
- confidence: sure

## A retained child cannot recover against a new declared parent
- where: src/react/useNodeBinding.ts:208 (useNodeBinding)
- scenario: Remove Zone A while keeping its separately rendered Panel mounted, so the Panel waits for A to return. Then change that Panel's parentId to the already mounted Zone B. The insertion effect that runs attempt is keyed to the id and store. The layout effect sees no Panel record and returns. The original waiter watches A and its event callback now rejects the changed parentId. The Panel stays missing even though B can host it.
- evidence: read
- severity: medium
- size: function
- cause: recovery waiters retain the originally missing parent
- confidence: sure

## Rehome can lose its survivor when an explicit child unmounts first
- where: src/react/useNodeBinding.ts:288 (useNodeBinding)
- scenario: Put a JSX Panel with an explicit parentId before its separately rendered nested Zone in the React tree. Give the Zone autoUnsplit and rehome, and add one imperative child to it. Remove both JSX bindings in a single update. If the Panel's deletion runs first, its cleanup immediately unregisters it, and the store auto-unsplits the Zone and lifts the imperative child into the grandparent. Zone cleanup then finds no record and never sends the survivor to rehome. The same setup with a physically nested JSX Panel uses the parent's coordinated teardown and sends the child to the declared destination.
- evidence: read
- severity: medium
- size: design
- cause: rehome coordination depends on React deletion order
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
