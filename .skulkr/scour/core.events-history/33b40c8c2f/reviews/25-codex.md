## Mutating the public gesture state can bypass begin and offer
- where: src/gesture.ts:79 (Gesture.state)
- scenario: A host initializes or resets a local drawing model with `const state = gesture.state(); state.message = ''`. Before the first begin (or after cancel) it throws on the frozen singleton despite the writable type. During a gesture the same API returns the writable internal record, so setting `state.armed = target` directly changes what release commits without offering the target first.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: function
- cause: exposed internal state with a writable type and inconsistent freezing
- confidence: sure

## The default release watcher can miss a stopped pointerup and leave a gesture active
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: Mount the CustomSeam-style grip inside an app wrapper that stops a matching pointerup from bubbling to window. The grip relies on watchRelease for completion and passes no capture option. Window never receives its bubble listener, the grip keeps its active pointer and refuses subsequent presses, and the watch stays installed. The default safety net should observe the event before the wrapper stops bubbling.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: line
- cause: release safety net listens in the bubble phase by default
- confidence: sure

## An insert preview clamps pins before adding the pane that makes room for them
- where: src/layout-node-adapter.ts:249 (projectDropChildren), src/layout-node-adapter.ts:364 (runStrategyForContainer)
- scenario: A strip has order [G, A, P], with P pinned at index 2 and autoPrune group G containing only S. Drag S to the end of the strip. The initial landing order [G, A, P, S] keeps P's slot, so the hover omits insertOrder. The preview removes G, clamps against [A, P], then appends S and shows [A, P, S]. Commit first adds S, then prunes G, so P still fits at index 2 and the final order is [A, S, P].
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: projected pin order uses the intermediate smaller child count
- confidence: sure

## Splitting a pane in preview leaves its layout channels describing the old slot
- where: src/layout-node-adapter.ts:506 (runStrategyForContainer)
- scenario: Use a parent strategy that emits a rectangle channel for rendering or hit geometry, and preview splitting a pane. The outer layout emits the channel for the full wrapper slot under ontoId. The adapter narrows ontoId's placement and adds the source half, but returns the same channels, so a host reading the rectangle channel still draws or tests ontoId over the original box and has no channel entry for the other half. Split projection should keep pane geometry and pane-keyed rectangle channels consistent.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/split-preview.ts
- size: design
- cause: split projection rewrites placements and sticky insets only
- confidence: sure

## A same-slot drop can move a pane without marking the layout as a preview
- where: src/layout-node-adapter.ts:410 (runStrategyForContainer)
- scenario: Use the preview test's custom strategy that honors an explicit `placement.cell` and otherwise uses the child's order index. Put the first child in column 1, then offer an insertion at seam 0, its existing order index. The adapter removes the old cell and the pane moves to column 0, matching the drop commit with `clearCell: true`. But the source index is unchanged, so the adapter skips baseline comparison and leaves isPreview unset. Container then treats the displaced real pane as ordinary chrome instead of substituting the drag ghost.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: preview detection requires an order change even when insertion clears placement
- confidence: sure

## A custom layout's channel-only reorder leaves the original drag chrome rendered
- where: src/layout-node-adapter.ts:437 (runStrategyForContainer)
- scenario: Use a custom strategy that holds each pane at its rectangle and uses its order to set opacity, a documented numeric layout channel. Drag a child to a different index. The strategy produces the tentative opacity values with identical placement rectangles, so the adapter does not infer isPreview and Container does not suppress the real source chrome. The renderer can therefore show both the real pane and the drag ghost even though the order preview changed what the strategy draws.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: preview comparison considers placement rectangles but ignores channels
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/layout-node-adapter.ts

<!-- done: 6 findings, files read: 12 -->
