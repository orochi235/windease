## Keyboard changes to form controls leave computed-style consumers stale
- where: src/react/stylesheet-watch.ts:280 (watchComputedStyle)
- scenario: Focus a checkbox and press Space after the focus notification has settled. If a `:has(:checked)` rule on its ancestor changes the authored margin of a zoomed container, the checked state changes without an attribute mutation, pointer event, or focus change. The border-box sizes can stay the same. The footprint keeps its old inline margin overlay instead of recomputing the margin from the new rule.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing form-state events
- confidence: sure

## A pane added while its Zone leaves misses the Zone's rehome
- where: src/react/useNodeBinding.ts:186 (rehomeWaitsForDeletion)
- scenario: Take the existing “rehomes a new explicit pane when its departing Zone has no replacement” case and remove the retained Panel from both renders. In one commit, remove the Zone with `rehome={archive}` and add the explicitly parented Panel. With no separately mounted descendant in the outgoing Zone, teardown unregisters it immediately. The new Panel waits for the removed Zone and throws “missing parent” instead of joining the same-commit rehome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferral depends on preexisting descendants
- confidence: sure

## A zoomed sticky container loses its sticky range
- where: src/react/zoomed-footprint.ts:224 (Footprint.settle)
- scenario: Put a `position: sticky; top: 0` Container with `scrollRef` in a block scroller before a tall sibling. It sticks within the scroller at scale 1. At scale 0.5 the footprint gives the Container's previously boxless wrapper a grid box. That grid area is now the sticky containing block and holds only the Container's own footprint. Scrolling the tall sibling takes the Container away instead of leaving it at the top of the scroller.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: generated grid traps sticky positioning
- confidence: sure

## A zero-area pane consumes a keyboard reveal's focus handoff
- where: src/react/reveal-focus.ts:236 (revealAndFocus)
- scenario: Reveal a focusable pane without a focus binding while the pane is still at zero width, such as when its chrome opens from a zero-width transition. A zero-area wrapper still passes `isVisibleFocusTarget`; the handoff cancels its retries and focuses that pane in the store before it has a visible focus box. With a binding, the same pane's zero-area client rect is rejected by `visibleFocusWrapper` and the handoff can wait for it to open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent wrapper eligibility
- confidence: sure

## Workspace seams ignore an SVG viewport that clips a root
- where: src/react/workspace-measure.ts:294 (measure)
- scenario: Inside a Workspace, put one root in an SVG `foreignObject` under a smaller SVG viewport with clipped overflow, then declare a seam to its neighbor. A root box can extend beyond the viewport because bounding-box measurement includes its clipped part. The ancestor loop skips both SVG elements, so the workspace can draw a seam and accept pointer input beyond that viewport even though the root is clipped there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping restricted to HTML ancestors
- confidence: sure

## Revealing a workspace root permanently makes its shell focusable
- where: src/react/reveal-focus.ts:264 (takeCaret)
- scenario: Use the keyboard to reveal a WorkspaceRoot whose children load later. Its shell initially has no tabindex. The provisional handoff writes `tabindex="-1"` on the shell, and neither a later successful handoff nor cancellation removes it. Clicking the shell's blank area can now take the caret from a focused pane, including after a later hide and reveal of the same mounted root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked provisional tabindex
- confidence: sure

## Rolling back a keyboard reveal leaves its handoff subscribed
- where: src/react/reveal-focus.ts:204 (revealAndFocus)
- scenario: In a throttled Store, a host shortcut activates a focused reveal button with `button.click()` inside `store.transact`. A subsequent operation throws and the host catches the rollback. The reveal sees its provisional visible truth and installs document listeners and a store subscription, then returns before arming its frame or expiry because the published pane is still hidden. The rollback sends no publication, so the handoff can stay registered indefinitely on an idle mounted workspace.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no rollback cancellation before publication
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts
<!-- done: 7 findings, files read: 12 -->
