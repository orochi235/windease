## Mounting a preset in a throttled store can trap React in a synchronous render loop
- where: src/react/useNodeBinding.ts:182 (useNodeBinding)
- scenario: Mount a declarative Panel in a store with publication throttling enabled. After the forced first rerender, getNode can still hold an older record, and even a fully published throttled record is a separate object from getNodeTruth. Each layout effect schedules another synchronous rerender despite making no further change, so React hits its maximum update depth.
- evidence: read
- severity: high
- fix:
- size: line
- cause: compares published state with pre-reconcile truth
- confidence: sure

## A hold-to-drag parent's CSS disables selection on a nested source's grips
- where: src/react/styles.css:143 (hold-to-drag handle selector)
- scenario: Nest a reorder: 'handle' list with touchScroll: true inside a pane of a reorder: 'handle' list with touchScroll: 'hold'. Mark selectable titles in the inner list as grips. The outer hold rule still sets user-select: none and disables the WebKit callout on those titles, even though pointer handling assigns the inner grips to the inner source and leaves touches alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hold selector crosses nested reorder sources
- confidence: sure

## A gesture can commit an updated target while the hook still shows the old one
- where: src/react/useGesture.ts:47 (useGesture)
- scenario: Build a custom seam whose target contains a pane ID and the proposed extent. Supply same by pane ID and describe using the extent. On a second pointer sample for the same pane, Gesture.offer stores the new extent and description but suppresses its notification, so the React hook still renders the previous armed extent and message while release commits the new extent.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: suppresses snapshot updates along with arm-change notifications
- confidence: sure

## Replacing a scroll element without rerendering its container leaves the old scroll binding active
- where: src/react/useContainerLayout.ts:100 (useElementBinding)
- scenario: Put a memoized Container inside two wrappers and use the same stable scrollRef to designate which wrapper scrolls. Switch the ref and overflow style from one wrapper to the other in the wrapper owner's state, keeping the Container's props unchanged. Changing ref.current never runs the Container's binding effect, so sticky panes and focus geometry keep using the old wrapper's scroll offset until the Container rerenders.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref replacement is only sampled on the binding owner's commits
- confidence: sure

## A suspended render can reorder panels using an uncommitted order prop
- where: src/react/useNodeBinding.ts:162 (useNodeBinding)
- scenario: Start a transition that changes an already mounted Panel's order, then suspend from its content. The render already replaced that Panel's entry in the parent's persistent registry. If the parent commits an independent update while the transition is pending and reuses the memoized child, its layout effect reads the speculative order and writes it to the store even though the Panel never committed that prop.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: speculative render mutates the committed child registry
- confidence: likely

## Content-width measurement switches to measuring intrinsic height in vertical writing mode
- where: src/react/styles.css:202 (windease-measure--w)
- scenario: Give a pane containing vertical Japanese text CSS writing-mode: vertical-rl and set hints.sizing.w to 'content'. The measurement box applies max-content to its inline axis, which is physical height, while ResizeObserver reports physical width to the layout. The width used for layout depends on the wrong wrapping constraint and the measurement box can extend vertically beyond the pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS logical axes used for physical width and height
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 6 findings, files read: 8 -->
