## Release fallback misses pointer events stopped by a descendant
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host calls the exported helper with its default options as a fallback for lost capture. The pointer is released over an embedded widget that stops pointerup propagation. The event never bubbles to the window, so the gesture stays active and the host's release cleanup never runs. The fallback needs to see the event in capture, as the library's own gesture hosts request explicitly.
- evidence: read
- severity: medium
- size: line
- cause: release fallback defaults to the bubble phase
- confidence: sure

## Async gesture commits can mutate the store after cancellation and outside undo
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A host supplies an async commit that awaits a save and then moves a pane. The callback type accepts it. On release, the callback starts, the promise check throws, the gesture reports cancellation and the transaction closes. When the save resolves the pane still moves outside that transaction. The synchronous callback contract should reject the async handler at the type boundary, as Store.transact and history restore do.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback permits async implementations
- confidence: sure

## Async gesture transaction adapters can close the gesture before applying the drop
- where: src/gesture.ts:24 (GestureOptions.undo.transact)
- scenario: A host passes an async transaction wrapper that awaits opening its undo batch and then calls the supplied function. The type accepts it, but release throws and cancels. Once the batch opens, apply sees the inactive generation and silently does nothing. The type should require a synchronous adapter so this wiring fails at compile time.
- evidence: read
- severity: low
- fix: src/react/useGesture.ts
- size: design
- cause: void transaction return permits async implementations
- confidence: sure

## Same-parent insert previews can lay out a child the host excluded
- where: src/layout-node-adapter.ts:449 (runStrategyForContainer)
- scenario: A filtered ContainerHost shows only some children of a strip, while a second host for the same store and parent still shows the excluded pane. Drag the excluded pane to a new position in its own parent. The filtered host omits it from drop.items, then treats its absence as an arrival and inserts it again. It temporarily reserves a strip slot for the excluded pane, then loses that slot on commit. The host's child filter should continue to apply to the existing child throughout the preview.
- evidence: read
- severity: medium
- size: function
- cause: filtered visibility is used to infer parent membership
- confidence: sure

## Auto-unsplit previews lose a promoted pane's measured size
- where: src/layout-node-adapter.ts:290 (projectDropChildren)
- scenario: Drag one of two panes from an auto-unsplit group into its parent. The sibling that will be promoted asks for content width and its measurement is registered on the group's host. The projected survivor already names the grandparent as its parent, so measuredPreviewSize sees no cross-parent move and never looks in the group's host. The outer strip computes the old group's preview slot using fallback width instead of the measured width of the promoted content.
- evidence: read
- severity: medium
- size: function
- cause: projected membership overwrites the measurement's source parent
- confidence: sure

## Split previews drop the target's measured extent from the outer slot
- where: src/layout-node-adapter.ts:278 (projectDropChildren)
- scenario: In a horizontal strip, a target pane requests content width and measures 100 px, and a sibling takes the remaining space. Hover a vertical split over that pane. The projected outer wrapper retains the sizing hint but loses the measured width, so the strategy distributes width as though the target were unmeasured. The preview moves the outer seam and draws the vertical split across the wrong width despite having the measured target width in the same call.
- evidence: read
- severity: medium
- size: function
- cause: split wrapper projection drops natural size
- confidence: sure

## Splitting a floated target previews the old tear size inside the new group
- where: src/layout-node-adapter.ts:582 (runStrategyForContainer)
- scenario: A tab with a preferred width of 90 px tears into a floating strategy at 240 px, then another pane is dragged onto it for an x split. The inner preview lays out the target with the 240 px preferred width. On commit prepareFloatWrap transfers the 240 px footprint to the outer wrapper and restores the target's 90 px hint inside it. The seam in the split preview therefore differs from the committed seam.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: inner split preview bypasses the floated target's dock metadata
- confidence: sure

## Split preview preserves obsolete pin indices on surviving siblings
- where: src/layout-node-adapter.ts:290 (projectDropChildren)
- scenario: Split source S onto T in a row ordered S, A, T, B with B pinned to index 3. After removing S the preview has three slots and B lands at index 2, but the strategy still receives B's pinned value of 3. After commit the store clamps B's pin to 2. A custom strategy that uses the documented pin index sees different inputs for the same slot before and after commit.
- evidence: read
- severity: low
- size: line
- cause: split preview rewrites pin metadata only for the target slot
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
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 8 findings, files read: 13 -->
