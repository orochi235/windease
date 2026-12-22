## A zero-distance release can use tear geometry captured before the final hit test
- where: src/dnd/DragEngine/commit/drop.ts:28 (commitDrop)
- scenario: A host-backed tear target moves or scrolls when its release resolver runs. The plan captures the old local point and extent, then readiness calls the resolver again. If the target still contains the pointer and still offers a tear, the comparison passes and the tab floats using the old coordinate mapping. The placement should use the geometry that passed final readiness.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release plan built before geometry revalidation
- confidence: likely

## An accepted collapse answer can fall back to false solely because other targets were queried
- where: src/dnd/DragEngine/accept/verdicts.ts:44 (AcceptVerdicts.answer)
- scenario: A host's collapse policy checks acceptance for 33 eligible destinations during a prospective layout. All can accept. The settle loop fills them, the 32-entry limit evicts an answer, and the retry reads false for that target. Since settle already filled that ID, it can return the result of a layout that treated the eligible target as ineligible.
- evidence: read
- severity: low
- size: design
- cause: eviction of answers still needed by the current settle pass
- confidence: sure

## Shadow teardown can leave the next drag without scroll listeners
- where: src/dnd/DragController.ts:770 (bindWindowScroll)
- scenario: A watchDragShadows observer starts a new drag when it receives the first removal from the old drag. The engine already reports no active drag, so tryBegin succeeds. The old unbindScroll is still set during the callback, so the new drag skips binding its window and shadow scroll listeners. The old drag's subscriber then clears the new drag's pointer identity and window fields.
- evidence: read
- severity: low
- size: function
- cause: teardown invokes observers before relinquishing session fields
- confidence: sure

## A measured inactive tab can tear out at its content size instead of the stack body size
- where: src/dnd/DragEngine/commit/tear.ts:126 (tearSizeReader)
- scenario: A host supplies a 200 by 100 natural size for an inactive content-sized tab in a stack with a 600 by 400 body and no tearSize. The stack places only the active tab, so the reader has a valid body rectangle in previous.fallback. It returns the inactive tab's natural size before that rectangle. The documented default is the size of the stack body.
- evidence: read
- severity: medium
- size: line
- cause: natural measurement takes precedence over an available body rectangle
- confidence: sure

## Cached admission can retain a child filter's old answer
- where: src/dnd/DragEngine/accept/check.ts:198 (itemsIn)
- scenario: A ContainerHost includeChild callback filters an existing child by an application setting. A drag first samples a destination while that child is filtered out. The setting then changes without replacing the host or changing store state, and the next sample offers the same plan. The trial cache tracks host identity and measurements but never records the filter's answer, so canAccept keeps seeing the old child list until the release clears the cache.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts
- size: function
- cause: untracked layout filter dependency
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

<!-- done: 5 findings, files read: 13 -->
