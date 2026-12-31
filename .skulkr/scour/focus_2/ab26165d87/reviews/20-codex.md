## A mounted root makes unchanged descendant measurements look stale
- where: src/focus/revealed.ts:151 (undrawnGeometry)
- scenario: Render a mounted zonelike root with visible children, which the focus model permits. Bind the announcer to a geometry source that reports an undated placement refusal for a child the core row projects as open, then reorder the row. Even though the root was already rendering the branch, drawnBranch rejects it because its lifecycle is mounted. The child is treated as newly shown and isCurrent returns false, so the comparison can count the withheld child and report the wrong position.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: historical visibility omits the mounted root rule
- confidence: sure

## Reorder comparisons use the new render mode for the old order
- where: src/focus/revealed.ts:33 (previousArrangement)
- scenario: A flow container holds A, Editor, B and has a strip configured with maxItems 2 for placed mode. In one transaction set its render hint to placed and reorder the children to B, Editor, A. With a measured host, Editor goes from position 2 of 3 to position 2 of 2. The historical projection uses the current placed hint on the old order, caps both orders at two, and suppresses the announcement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: historical parent hints ignored
- confidence: sure

## A strategy swap drops the outgoing answer from unmeasured hosts
- where: src/focus/strategy-visibility.ts:697 (captureOutgoingLayouts)
- scenario: Attach a ContainerHost whose registry maps a custom ID to stackStrategy and let its shownChildren answer before the host has a viewport. Select Editor, the second child. In one transaction switch to a strip capped at one item and move Editor to the first slot. Both arrangements expose Editor as position 1 of 1. The capture skips the outgoing host because its viewport is null, so the historical comparison treats the custom ID as an unknown strategy and counts both old tabs, issuing a spurious announcement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outgoing host capture requires a viewport even for viewport-independent visibility
- confidence: sure

## Reusing a caller-owned page state can make a cached trial survive a page change
- where: src/focus/strategy-visibility.ts:603 (recordedInputs)
- scenario: A headless caller keeps a mutable PageState as its layout state and draws page 0 with runStrategyForContainer. A drop trial reads that state to project visibility. The caller changes state.page to 1 and redraws with the same state object while the store state and other layout inputs stay the same. The dependency check compares the current state with the same already-mutated object, so a trial that projected page 0 can be reused on page 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trial dependency aliases mutable caller state
- confidence: likely

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
