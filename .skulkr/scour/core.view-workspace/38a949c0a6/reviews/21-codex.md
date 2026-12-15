## Importing core reads browser local storage
- where: src/trace.ts:123 (readInitialConfig)
- scenario: Import core in a browser without an explicit trace override and module initialization reads window-backed local storage. The audit's core boundary requires browser reads to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/index.ts, src/trace-dom.ts
- size: design
- cause: browser configuration discovery in shared core initialization
- confidence: sure

## Restoring an emit spy silently disconnects active recorders
- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Start a Vitest spy on store.events.emit, create a recorder, then restore the spy while the recorder is still needed. Spy restoration replaces the forwarding function with the prototype method. Every subsequent emission is missing from the active recorder until another call to recordEvents reinstalls the wrapper, so a negative assertion can pass despite the event firing.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/test-utils/record-events.test.ts
- size: design
- cause: forwarding hook is installed on the same property the spy restores
- confidence: sure

## Mapping screen bounds back through a rotated workspace inflates its panes
- where: src/view-dom.ts:364 (contentRectMapper)
- scenario: Place two 100 × 100 workspace roots side by side in a wrapper rotated 45 degrees. Workspace.measure gives the mapper each root's roughly 141 × 141 screen bounding box. Inverse-projecting that rectangle creates a 200 × 200 layout rectangle instead of recovering the root's 100 × 100 box. Workspace sizing and overlap checks use the enlarged rects, and Container's flow split preview similarly paints beyond the pane.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/Container.tsx
- size: design
- cause: inverse projection of an axis-aligned bounding box after rotation discarded the original corners
- confidence: sure

## A responsive workspace can draw a seam that never responds to dragging
- where: src/workspace.ts:81 (seamId), src/workspace.ts:516 (dispatchWorkspaceSeam)
- scenario: Declare an x seam and then a y seam for the same two roots, with CSS laying them out side by side on wide screens and vertically on narrow screens. The narrow layout emits only the y seam because the x seam has no cross-axis overlap. Its drag event still resolves to the first, x-axis declaration. That declaration has no geometry, so pointer and keyboard resizing both do nothing.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: design
- cause: affordance ids omit the axis
- confidence: sure

## A workspace hide stays armed after the root grows away from its floor
- where: src/workspace.ts:344 (canCommitWorkspaceBury)
- scenario: Push a seam past the sidebar floor until hide arms, then have the host restore a larger sidebar width with setHints while the pointer remains down. Release without moving again. Commit validation checks that the sidebar could be hidden at the minimum, but never checks that the live size is still there. The release hides the enlarged sidebar and can overwrite the host's newer size with the pre-drag size.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: release validates endpoint eligibility without validating current position
- confidence: sure

## Quick workspace drags can lose all overshoot before a throttled publication
- where: src/workspace.ts:358 (seamAffordance), src/workspace.ts:531 (dispatchWorkspaceSeam)
- scenario: With throttled notifications and overshoot set to hide, start 20 px from the sidebar floor and move toward it by 20, 15, and 15 px before the next publication. Dispatch reaches the floor on the first move and holds there. The handle still sees 20 px of remaining travel for each later move, so both 15 px deltas count as zero overshoot. Releasing within the publication window leaves the sidebar visible even though the pointer traveled 30 px past the floor, exceeding the default 24 px threshold.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/AffordanceHandle.tsx
- size: design
- cause: drag writes use truth while overshoot travel uses published bounds
- confidence: sure

The listed path `src/throttle.ts` is absent from frozen commit `d6e4314b901005b4c98b65dd62b2a56099a75c8f`. Commit `a2cbc3b9` split it into `src/throttle/`.

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
