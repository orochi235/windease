## History accepts async restores that can mutate the store after undo has failed
- where: src/history.ts:60 (HistoryController.undo and redo)
- scenario: Pass an async restore that reads a saved document and then calls deserialize(store, snapshot). It typechecks against the void callback. Undo invokes it, throws the synchronous-callback error and restores the old cursor. The callback resumes later, hydrates the older document and can trigger history pushes with restore suppression already lifted. The declared restore type should reject an async implementation before it can run.
- evidence: read
- severity: medium
- fix: src/errors.ts
- size: design
- cause: void callback accepts promises and validation happens after invocation
- confidence: sure

## Gesture delivers to a subscriber removed during the same notification
- where: src/gesture.ts:252 (Gesture.notify)
- scenario: Register a subscriber that switches tools on arm and unsubscribes the old tool's renderer, followed by that renderer's subscription. Offering a target still invokes the renderer after its teardown because notify iterates a snapshot and checks only the gesture state. The removed renderer should receive no update after unsubscribe.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing subscription membership check during delivery
- confidence: sure

## Gesture accepts async commits that can apply a canceled operation later
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: Give a custom gesture an async commit that awaits a host confirmation and then moves a pane. The callback type accepts it. Release invokes the callback and reports cancellation by throwing, but the pane still moves after confirmation with the gesture and its undo transaction already closed. The declared commit type should reject an asynchronous callback.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback accepts promises and validation happens after invocation
- confidence: sure

## The default release watcher misses events stopped by descendant controls
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom gesture uses watchRelease(id, handlers) as its documented window-level safety net. After it loses capture, the pointer is released over a nested control whose pointerup handler stops propagation. The default bubbling listener never sees the release and the gesture stays active. The default watcher should observe the event before the descendant handles it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a release safety net defaults to the bubble phase
- confidence: sure

## Inserting before an auto-unsplit group's hidden survivor previews its reveal handle on the wrong seam
- where: src/layout-node-adapter.ts:257 (projectDropChildren)
- scenario: A strip with reveal handles has children [group, B]. The autoUnsplit group contains a visible dragged pane S and a hidden pane H. Preview insertion before group and commit the move. The group dissolves into H, so the committed order is [S, H, B] and H's reveal handle belongs between S and B. The preview records H under its own ID, but the order and position maps contain only the group ID for that slot. The gap update at line 414 skips H, placing its handle before S.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected hidden survivor ID differs from its order key
- confidence: sure

## A split preview keeps the two-pane group that the drop itself dissolves
- where: src/layout-node-adapter.ts:208 (projectDropChildren)
- scenario: Create a two-pane autoUnsplit strip group with Store.splitInto, then drag one of its two children to split the other in that group. The preview draws the new split inside the existing group's viewport. During commit, the two children enter the new wrapper, leaving it as the only child of the old group. Store.settle auto-unsplits the old group and lifts the new wrapper into the grandparent, where its placement and strategy geometry can differ. For example, the old group can have padded strip config and the new wrapper can have none. A preview confined to the retiring group should be suppressed or projected into the surviving parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split projection models the source departure without settling the second removal
- confidence: sure

## A preview gives an incoming pane pin priority in a container that disables pinning
- where: src/layout-node-adapter.ts:327 (runStrategyForContainer)
- scenario: In a headless insert preview, append a pane pinned in its source parent to a strip with allowsPinning false, maxItems 1 and one ordinary incumbent. The incoming layout item carries the old pin, so capacity selection paints the incoming pane and withholds the incumbent. Commit the same insertion with moveNode. The destination clears the pin and layout keeps the incumbent. The preview should apply the destination's pinning policy before capacity selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the incoming layout item retains a pin the destination will clear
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

<!-- done: 7 findings, files read: 12 -->
