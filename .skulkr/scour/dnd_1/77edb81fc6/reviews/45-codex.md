## An unchanged drop plan keeps using a stale natural measurement for admission
- where: src/dnd/DragEngine/accept/outcomes.ts:29 (DropTrials.reuseOrRun)
- scenario: Hover an unsized content-measured pane over a floating destination before the source host supplies its natural size. The floating strategy refuses it. Once the host measures it, replaying the same hover or releasing at the same point reuses the refusal because neither the plan nor the store version changed. The now-sized pane should be admitted.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragController.ts, src/react/useContainerLayout.ts
- size: design
- cause: host measurement changes are outside the admission cache key
- confidence: sure

## A stable accept policy can reject all later samples using its first answer
- where: src/dnd/DragEngine/accept/trial.ts:123 (trialFor)
- scenario: A registered policy reads an application permission flag that is initially off, so the pointer arms no drop. The host turns the flag on while keeping the same registered callback and store. Subsequent movement within the same insertion lane and pointer-up reuse the original refusal, so the newly permitted drop never reaches the commit check.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: admission cache treats host callback results as versioned store data
- confidence: sure

## Ending a headless drag leaves its auto-scroll session unreset
- where: src/dnd/DragEngine/engine.ts:607 (clear)
- scenario: A headless host implements DropTarget.scroll.by with a fractional accumulator and scroll.reset to clear it. Drag to the edge until scrolling starts, then cancel or drop in place. clear discards the scroll target id without calling reset, and the next drag starts with the old accumulator. Ending the drag should reset the last scroller.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: teardown drops the scroller identity before resetting its host
- confidence: sure

## A drop that dissolves its destination bypasses that destination’s refusal
- where: src/dnd/DragEngine/accept/check.ts:82 (admitsOutcome)
- scenario: Set accepts: false on an autoUnsplit container containing two panes, then drag one pane to split with the other within that container. The split wrapper becomes its sole child and replaces it. The trial skips the dissolved container's hard rule and accepts the split. The same shortcut skips an acceptPolicy that would return false.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: the admission check only reads the actual destination after the trial has removed it
- confidence: sure

## Acceptance changes the identity of object keys in strategy option maps
- where: src/dnd/DragEngine/accept/check.ts:299 (copyPolicyData)
- scenario: A custom strategy stores a Map keyed by shared category objects, and the drop policy looks up a category object it already holds. The map handed to the policy uses copied keys, so has(category) reports false while the same lookup in the strategy succeeds. The repository's configuration snapshot preserves Map key identity.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the defensive option copy clones identity-bearing map keys
- confidence: sure

## Mutating a URL in acceptPolicy changes store configuration outside the transaction journal
- where: src/dnd/DragEngine/accept/check.ts:318 (copyPolicyData)
- scenario: A custom strategy has a URL option. A policy narrows the option with instanceof URL, sets a query parameter to test a candidate URL, and returns false. The URL is still the store's original object, so the change persists after the refused trial, with no store event or undo record.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the defensive option copy returns the original URL
- confidence: sure

## The accept check loses the natural size of a promoted survivor
- where: src/dnd/DragEngine/accept/check.ts:181 (itemsIn)
- scenario: Drag one child from a two-child autoUnsplit stack into its outer container. The remaining content-sized child takes the stack's slot. The acceptance list asks the outer host for that child's measurement although the child is still rendered and measured by the stack. A destination policy that requires a size for each item refuses, even though the preview adapter can find the survivor's existing measurement through its previous parent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: only the dragged item is looked up under its pre-drop parent
- confidence: sure

## Sweeping a large list retains a full trial order for each insertion seam
- where: src/dnd/DragEngine/accept/outcomes.ts:40 (DropTrials.reuseOrRun)
- scenario: Drag across a long strip without a store update, visiting each insertion seam as the list scrolls. Each distinct plan retains its trial reader, including a replacement childOrder array for the whole strip. Visiting N seams in an N-child strip retains quadratic order data until the drag ends, although only the current outcome is needed to draw the preview.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: trial readers are memoized without a per-drag size limit
- confidence: sure

## Cancelling from a target reader can leave a shadow scroll listener installed after teardown
- where: src/dnd/DragController.ts:757 (bindWindowScroll)
- scenario: Start dragging a grip inside a shadow root. While the initial shadow scan reads a target's element or scroll element callback, the host cancels the drag because that target has gone away. The idle handler removes the current scroll listeners, then the old scan resumes and subscribes to the already collected source root. Nothing removes that listener if no further drag occurs.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: an in-progress shadow scan is not invalidated by drag teardown
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 9 findings, files read: 13 -->
