## Collapsed auto-fit columns make a one-column flow grid use horizontal seams
- where: src/react/dnd/useDropIntentTarget.ts:174 (flowAxis)
- scenario: Drag an incoming card over a wide flow Zone with `grid-template-columns: repeat(auto-fit, minmax(100px, 1fr))` and cards assigned to `grid-column: 1`. CSS reports the used column followed by collapsed 0px columns. The count selects x, so the top and bottom halves of the same card offer the same seam at a fixed x instead of offering the seams before and after that card.
- evidence: read
- severity: medium
- size: function
- cause: grid axis inference counts collapsed tracks
- confidence: sure

## A drop registration stays present when its box is excluded from paint
- where: src/react/dnd/useDropTarget.ts:70 (useDropRegistration)
- scenario: Put the drop ref on a box with explicit width and height, then toggle `content-visibility: hidden` on that box while dragging. The mutation watcher sees the paint change, but the registered reader only checks connection and inert ancestors, and the controller's bounds still admit the box. The same presence check lets an override underneath a `display: none` ancestor mask an earlier visible registration for the same node, even though the override later fails its bounds check.
- evidence: read
- severity: medium
- size: function
- cause: paint check used for notification but discarded for hit testing
- confidence: sure

## Translating a drop target can leave its stationary hover on screen
- where: src/react/dnd/useDropTarget.ts:99 (useDropRegistration)
- scenario: After a pointer settles over a registered target, change its own class to move it away with a CSS transform. The attribute observer sees the class change, but the element remains eligible and has the same ancestry, so it never resamples. The old hover and its preview persist until another pointer event or other refresh, even though a release already resolves against the new position.
- evidence: read
- severity: medium
- size: function
- cause: geometry mutations ignored when paint eligibility is unchanged
- confidence: sure

## Slotted grips can start pointer reorders but never get touch claiming
- where: src/react/dnd/useReorderSources.ts:233 (bindHandlePolicy)
- scenario: Render a reorderable pane inside an open shadow root with a slot under its wrapper and supply a light-DOM element marked `data-windease-handle` to that slot. The composed pointer path passes the wrapper's grip check, but the policy binder only queries DOM descendants and open shadow roots. It never visits the assigned light-DOM grip, so a moving finger can scroll and cancel the reorder while a mouse works.
- evidence: read
- severity: medium
- size: function
- cause: policy discovery follows DOM descendants while pointer admission follows the composed tree
- confidence: sure

## An unscoped tab model can keep stale tabs after its container changes strategy
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Render a memoized tab bar outside layout scope using `useStack`. Start with a plain stack showing A and containing B marked floating. Switch the container to a registered `floatingStrategy(stackStrategy)` that still shows A. The child records and fallback active ID are unchanged, so neither subscription triggers a render and the bar keeps listing B, which the new inner stack excludes.
- evidence: read
- severity: medium
- size: function
- cause: tab membership reads the container without subscribing to its record
- confidence: sure

## Mixed stretch and center alignment assigns part of a wrapped flex line to the previous line
- where: src/react/dnd/useDropIntentTarget.ts:356 (stretchedFlexTracks)
- scenario: A 300px-high wrapping row flexbox has two full-width cards with equal 50px intrinsic heights and no gaps. The first stretches to its 150px line and the second is centered in the next 150px line. The resolver treats the first card's measured 150px as intrinsic and adds 50px to each measured line, placing the line boundary at y=200 instead of y=150. Near the trailing edge at y=175 it offers the seam after the first card instead of after the second.
- evidence: read
- severity: medium
- size: function
- cause: residual flex line space is redistributed from already stretched boxes
- confidence: sure

## Changing the edge-scroll hot zone leaves a stationary cursor inactive
- where: src/react/dnd/useDropIntentTarget.ts:531 (useDropIntentTarget)
- scenario: A dragged card is held 30px inside an edge of a scrollable target with a 20px edge-scroll margin. Increase the margin prop to 48px during the drag. The updated option is visible to the next sample, but it does not change the memoized registration or the inputs that trigger resampling. With the cursor stationary and no running scroll loop, scrolling never starts.
- evidence: read
- severity: low
- size: line
- cause: edge-scroll settings omitted from stationary invalidation
- confidence: sure

## A flowed pager exposes inactive tabs that its tab callback cannot show
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: Wrap the built-in stack in `pageStrategy` with `mode: 'flowed'` and show A and B. The pager puts each on its own page because the stack reports every pane except the active one as unplaced. On A's page the tab model still lists B. Calling `activate(B)` only changes the inner active ID, while the pager continues to pass just A to that inner stack, so the exposed tab cannot display B.
- evidence: read
- severity: medium
- size: function
- cause: tab membership ignores flowed page boundaries
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
