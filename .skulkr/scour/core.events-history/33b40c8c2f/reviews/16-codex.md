## A gesture checks release permission twice before a normal commit
- where: src/gesture.ts:156 (Gesture.release)
- scenario: A drag target's accept policy returns true on hover and samples live state again on release. Even with no undo wrapper and no change to the armed target, the release calls the policy twice in succession. A policy that consumes a one-use approval on release passes the first call and then causes the drop to be canceled on the second. The gesture contract calls for one release check for that target.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: duplicate permission checks around the apply closure
- confidence: sure

## A stopped pointerup bypasses the window release fallback
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom seam uses watchRelease with default options as in the README, then loses pointer capture. The pointer comes up over a widget whose pointerup handler stops propagation. Neither the seam nor the window bubble listener sees the release, so the gesture stays active. Window capture would see the release before the widget handles it.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: line
- cause: default bubble-phase fallback
- confidence: sure

## A promise-returning gesture commit can mutate state after release has canceled
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A custom gesture uses an async commit that updates a pane and then awaits persistence. The callback type accepts it. release invokes it, then detects the Promise and throws, reporting cancellation after the pane has already changed. Code after the await can also run after the gesture has ended.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: design
- cause: a void callback type accepts Promise-returning functions
- confidence: sure

## An async undo wrapper can silently drop the gesture commit
- where: src/gesture.ts:161 (Gesture.release)
- scenario: A custom undo.transact awaits a host undo batch before invoking apply. Its void signature accepts the async wrapper. release ends as canceled before apply runs, and the generation/active check then discards apply. If the wrapper rejects, that rejection is also unhandled.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: design
- cause: the transaction callback's return is neither constrained nor checked
- confidence: sure

## An asynchronous history restore can leave the document and cursor on different entries
- where: src/history.ts:55 (HistoryController.undo and redo)
- scenario: With A and B in history, call undo with an async restore that waits for a renderer to become ready before applying A. The signature accepts it. Undo throws and restores its cursor to B, then the already-running callback applies A. A subsequent undo offers A again, or a subscriber records the late A as a new edit.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: design
- cause: restore signatures accept async callbacks that are rejected only after invocation
- confidence: sure

## An async machine entry hook can generate an unhandled rejection
- where: src/fsm.ts:61 (Machine.send)
- scenario: A caller gives onEnter an async hook that loads data on entry. The hook is accepted by MachineDef and the transition succeeds, but a failed load rejects the Promise that send discarded. The host gets an unhandled rejection, whereas the machine already observes and reports rejected subscriber callbacks.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: function
- cause: entry-hook return value is ignored
- confidence: sure

## A rejected async gesture subscriber escapes error handling
- where: src/gesture.ts:234 (Gesture.notify)
- scenario: A host subscribes with an async handler that sends gesture state to an external view. If the update rejects, the synchronous try/catch has already exited and the host gets an unhandled rejection. A synchronous failure from the same handler is caught and traced.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: subscriber Promise is discarded
- confidence: sure

## The drop preview can keep an auto-unsplit survivor in its old grid cell
- where: src/layout-node-adapter.ts:183 (projectDropChildren)
- scenario: A grid contains an autoUnsplit group whose remaining pane has a cell in its inner grid. Drag the group's other pane to an empty cell in the outer grid. The preview lifts the survivor while preserving its inner cell if the wrapper had no cell. On commit, unsplit moves the survivor across parents, which clears the old cell, so it flows into a different outer slot.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: line
- cause: survivor projection retains a parent-relative cell cleared by moveNodes
- confidence: sure

## An incoming tab stays hidden in the drop preview even when the stack activates arrivals
- where: src/layout-node-adapter.ts:248 (runStrategyForContainer)
- scenario: Drag a pane from another container onto a stack with an explicit activeId and show set to 'dropped'. The preview includes the incoming pane but passes the current activeId into stackStrategy, which withholds the new pane. The committed move activates the new pane through showArrival, so the preview shows a different tab than the drop does.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: preview projects the new child list with the pre-drop active tab
- confidence: sure

## A live drop preview removes reveal handles for unrelated hidden panes
- where: src/layout-node-adapter.ts:288 (runStrategyForContainer)
- scenario: Hide a pane in a strip configured with overshoot 'hide', then drag a different pane into the strip. Even when the insertion leaves the hidden pane's slot unchanged, the preview gives the strip no hidden items, so the reveal handle disappears while hovering and reappears when the preview ends. The hidden pane still belongs to the strip throughout.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: hidden slots are omitted instead of projected with the preview order
- confidence: sure

## The first-tree demo overflows narrow guide viewports
- where: src/guide/demos.tsx:17 (FirstTree)
- scenario: Open the guide at a 375px viewport. Chapter padding leaves even less room for the demo, but Zone turns the supplied 420px viewport into a 420px inline width. The zone and its right pane extend past the chapter's available width, so viewing both panes requires horizontal scrolling. The demo can retain its designed viewport while fitting it to the available width.
- evidence: read
- severity: low
- fix: src/guide/demos.tsx
- size: line
- cause: fixed-width root with no responsive fit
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

<!-- done: 11 findings, files read: 12 -->
