## Reading an authored class transform cancels a running view transition
- where: src/react/container-layout/scoped-styles.ts:61 (stylesheetTransform)
- scenario: A Container with a nonidentity view has a class that sets transform and transition: transform 300ms, and its view changes from scale 1.5 to 2. The generated transform starts transitioning, then the transitionrun or transitionstart event invokes the computed-style reader. The reader applies a zero-duration transform transition, removes the generated transform and forces style, then forces style again with the generated transform restored. This cancels the running transition and jumps to the target scale instead of letting it animate.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forced cascade sampling of the live transitioning property
- confidence: sure

## A replacement layout host emits measurement notifications during render
- where: src/react/container-layout/layout.ts:186 (useDropContainerLayout)
- scenario: During a live drop preview on an outer Container without a collapse policy, change a nested StrategyRegistryProvider's registry while its measured strip uses overflowMode: 'unplaced'. Seeding the detached replacement with setViewport synchronously calls nestedHostChanged. The ancestor host's successful preview has an attempted outcome and no saved row, so recheck invalidates it and calls its React subscriber while the nested Container is still rendering. The new host's viewport should only notify other renderers after commit.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: render-time viewport seeding uses the notifying setter
- confidence: sure

## Teardown leaves scroll introduced by a leading overflow margin on reversed axes
- where: src/react/container-layout/overflow.ts:448 (release)
- scenario: An RTL scroll wrapper contains a desktop and a wider sibling that sets the horizontal scroll range. At scrollLeft -100, the desktop gains a 30px generated left margin without changing the scroll range. compensatedScroll moves the offset to -70. Unmount the desktop while the sibling remains. release leaves scrollLeft at -70, so the surviving content keeps the 30px scroll correction from the removed desktop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown assumes reversed-axis compensation never moves the offset
- confidence: sure

## A CSS transform animation overrides the container view
- where: src/react/container-layout/styles.ts:68 (viewedStyle)
- scenario: Give an unfitted Container a scale of 2 and a class with a keyframe animation that sets transform on the container box, such as a small translateY entrance animation. The generated view is a normal inline transform, so during the animation the keyframe transform replaces it and the container is drawn at scale 1. Its view should remain at scale 2 throughout the entrance. An authored stylesheet transform marked !important similarly replaces the entire view.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts, src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: authored CSS and the generated view compete for one transform declaration
- confidence: sure

## Loading the baseline stylesheet after mount loses overflow origin compensation
- where: src/react/container-layout/overflow.ts:170 (useOverflowExtent)
- scenario: Mount a desktop with left overflow before its lazy-loaded windease stylesheet arrives. The inline fallback supplies margin-left and the scroller compensates for it. When the stylesheet appears, the ownership probe finds that the existing inline fallback wins and sets cascade true and left false. React then removes the inline fallback, so the stylesheet now supplies the generated margin, but refresh(false) skips the ownership probe because the requested side did not change. The hook undoes scroll compensation even though the same generated margin remains.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measuring stylesheet ownership before removing the inline fallback
- confidence: sure

## Files read

src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts

<!-- done: 5 findings, files read: 6 -->
