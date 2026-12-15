## Unsplit carries the survivor's inner sticky placement into an outer slot that was not sticky
- where: src/split.ts:986 (unsplitNode)
- scenario: In a scrolling outer strip, split a regular pane across the other axis, set `sticky: true` on the original pane in the inner strip, and dissolve the wrapper with that pane as its sole child. The wrapper's placement had no sticky key. The promotion merge leaves the inner key on the survivor, so it now sticks in the outer scrolling strip even though the wrapper did not.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inner placement is only partially cleared before restoring the outer slot
- confidence: sure

## Unsplit overwrites a tab selection made by a synchronous move listener
- where: src/split.ts:993 (unsplitNode)
- scenario: A stack displays a group with one child and has another visible tab. A `node.moved` listener uses `setActiveChild` to select the other tab when the survivor moves up. Unsplit then replays the group's captured `activeId` and selects the survivor, discarding the listener's decision. The corresponding wrap path hands off the selection before departure so the same listener can choose another tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale selection replay after departure events
- confidence: sure

## Strict wrap evaluates collapse while the target still belongs to its old parent
- where: src/split.ts:386 (proposedPane), src/split.ts:577 (assertSplitFits)
- scenario: Use a collapse policy that returns 24px for empty containers under a strip and leaves empty containers under a stack open. Split a visible empty container in a stack into a horizontal strip, passing a 220×100 slot and an 80px width floor. Admission sees the old stack parent and accepts. After the move the new strip consults the policy again and lays the original pane out at 24px, below the accepted floor.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: design
- cause: proposed geometry evaluates a parent-dependent policy against the pre-move tree
- confidence: sure

## Strict splitInto accepts floors that fit the old pane but overflow its replacement
- where: src/split.ts:677 (assertSplitIntoFits)
- scenario: A horizontal fill strip is 800px wide. The onto-pane requests a preferred width of 500px and its hintless sibling fills the remaining 300px. Bring a pane from another container and call horizontal `splitInto` with the measured 500px slot and a strict 220px width floor per pane. Admission accepts because 440px fits. The replacement group carries placement but omits the onto-pane's preferred width, so it and the sibling each receive 400px. The inner strip now needs 440px and overflows the allocated slot.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: strict admission assumes the replacement preserves the measured outer extent
- confidence: sure

<!-- src/snapshot.ts is absent at the frozen commit. Commit 9b241cb1 split it into src/snapshot/ modules. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 4 findings, files read: 3 -->
