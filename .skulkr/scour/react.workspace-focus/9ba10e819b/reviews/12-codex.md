## A zone can retain registrations for children whose renders never commit
- where: src/react/useNodeBinding.ts:272 (useNodeBinding)
- scenario: A descendant of a mounted Zone repeatedly tries to render different keyed Panels in transitions, each suspending before commit. Each attempted Panel adds its ID to the parent registry's observed Set during render. No abandoned Panel installs the cleanup that calls forget. With the Zone itself unchanged and no child committing, the observed Set grows with every abandoned selection.
- evidence: read
- severity: low
- fix: src/react/useNodeBinding.ts, src/react/ParentContext.tsx
- size: design
- cause: render-time writes to a persistent child registry
- confidence: sure

## Replacing a preset can strand surviving grandchildren outside the store
- where: src/react/useNodeBinding.ts:248 (useNodeBinding teardown)
- scenario: Mount a root Zone and, in separate stable JSX branches, a child Zone with an explicit parentId naming the root and a Panel with an explicit parentId naming the child Zone. Key-remount only the root Zone under the same node ID. The old root's cascade unregisters both descendants and recovery re-registers only the direct child Zone. The Panel stays mounted in React with no store record or registration waiter, so it disappears from the child Zone's layout.
- evidence: read
- severity: medium
- size: function
- cause: cascade recovery selects only bindings declared directly under the removed node
- confidence: sure

## A scroll or viewport ref that starts empty can stay unbound when its element mounts
- where: src/react/useContainerLayout.ts:110 (useElementBinding)
- scenario: A mounted Container receives a scrollRef whose element is attached later by a sibling component's state update, such as a delayed or conditionally mounted scroller. The Container does not rerender on that commit. Its layout effect initially found null and created no observer, and assigning ref.current does not run the effect. The later element's scroll events and size never reach the layout host until an unrelated Container render.
- evidence: read
- severity: medium
- size: design
- cause: polling a mutable ref only on host commits or callbacks from an existing target
- confidence: sure

## Leading overflow moves the layout origin in right-to-left scrollers
- where: src/react/useContainerLayout.ts:537 (useOverflowOrigin)
- scenario: Use the documented desktop scroll wrapper in a right-to-left interface, with a pane dragged past the left edge. As the leading margin grows, the hook adds that amount to scrollLeft. At the RTL scroll origin scrollLeft is zero and the scrollable range extends toward negative values, so the positive write clamps to zero instead of holding the layout origin still.
- evidence: read
- severity: medium
- size: function
- cause: compensation assumes a nonnegative horizontal scroll range and a physical left origin
- confidence: likely

## Handle-only touch reordering loses its touch policy in browsers without CSS scope support
- where: src/react/styles.css:134 (handle-only reorder touch styles)
- scenario: On an iPhone running Safari 16, use the README's reorder: 'handle' and ordinary span grip in a scrolling list. Safari drops the @scope rule, including touch-action: none and inline-block. The browser takes over the swipe as a scroll and can cancel the pointer sequence instead of letting the grip reorder the row.
- evidence: read
- severity: low
- fix: src/react/styles.css, src/react/dnd/useReorderSources.ts
- size: function
- cause: structural touch handling depends exclusively on CSS @scope
- confidence: likely

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 5 findings, files read: 8 -->
