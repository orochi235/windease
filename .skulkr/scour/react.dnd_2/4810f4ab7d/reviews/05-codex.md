## Wrapped flex rows can merge across a real line break
- where: src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)
- scenario: A 200px-wide wrapping row has a 40px column gap and two 90px panes. The second has margin-inline-start: auto, so it wraps and starts at x=110 while the first ends at x=90. Hover the empty left side of the second row. Main-axis progress merges both rows and midpoint scanning inserts before the first pane. That point should select the seam before the second pane.
- evidence: read
- severity: medium
- size: function
- cause: main-axis progress treated as proof of track membership
- confidence: sure

## A custom split's logical edge is reversed in a mirrored container
- where: src/react/dnd/useDropIntentTarget.ts:494 (useDropIntentTarget)
- scenario: Under scaleX(-1), a custom dropIntent that always returns an x-axis split with edge 'start' asks for the dragged child first in the new strip. The hook turns it into 'end' before sending it to the engine. The same intent supplied through useDropTarget goes to the engine unchanged.
- evidence: read
- severity: low
- size: function
- cause: screen-edge correction applied to caller-authored intents
- confidence: sure

## An incoming tab preview can block an enclosing split
- where: src/react/dnd/useDropIntentTarget.ts:319 (useDropIntentTarget)
- scenario: Put a one-tab stack with stacked 24px bars inside a horizontal strip with splitting enabled. Enter the stack's tab band with an incoming drag, opening a preview with two bars. Move to y=35 within a 200px-tall stack, midway across its width. That point is in the original pane body and the outer strip's top split band, but the preview moved the body below y=48. The measured preview tells the stack to keep accepting the tab there. The same point approached directly over the pane gives the outer strip the split.
- evidence: read
- severity: medium
- size: function
- cause: stack handoff tests preview geometry
- confidence: sure

## A policy update can leave an accepted drop preview on screen after it starts refusing
- where: src/react/dnd/useDropTarget.ts:115 (useDropTarget)
- scenario: Hold the pointer over a target with an accepting policy, then rerender with a refusing policy when a React setting changes. The memoized registration keeps the same identity because both callbacks are present, so the update that would resample hover never runs. The target remains marked accepted and can keep showing its insertion gap until the pointer moves. Releasing at that point samples the new policy and rejects.
- evidence: read
- severity: medium
- size: function
- cause: registration resampling tracks callback presence rather than changes to the decision
- confidence: sure

## A responsive grip can stay forced to inline-block after its CSS switches to flex
- where: src/react/dnd/useReorderSources.ts:87 (bindHandlePolicy)
- scenario: Mount a reorder handle styled as an inline span at narrow widths and as a flex box under a desktop media query. It receives the inline-grip marker at mount. Resize across the breakpoint. The observer sees no mutation, so the marker's important display rule keeps overriding the now-applicable flex layout.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: function
- cause: computed display cached through media query changes
- confidence: sure

## A failed same-parent split projection shades the source's original pane
- where: src/react/dnd/useDropPreview.ts:119 (splitPreviewStyle)
- scenario: Use a horizontal strip with two panes and enable split-on-drop, with splitConfig setting the new strip to overflowMode 'unplaced'. Give both panes 80px minimum height in a 120px-high slot. Hover near the top edge of the other pane. The engine offers a split, but the preview cannot place both halves and returns the ordinary layout. The shade uses the existing source pane's full rect because the requested mode was 'layout'. It should stay at the onto-pane or disappear when the projection fails.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: requested preview mode mistaken for a successful layout projection
- confidence: sure

## A stack readout selects a collapsed zoom target while another tab is showing
- where: src/react/dnd/useStack.ts:75 (useStack)
- scenario: Give a stack activeId A and zoom B. B is an empty child container that the store's collapsePolicy holds at a fixed extent. The stack strategy skips zooming the collapsed child and lays out A. A sibling toolbar using useStack reports B as active, so a close-active action like the one in the Tab Stack story acts on B while A is on screen.
- evidence: read
- severity: medium
- size: function
- cause: fallback selection omits the strategy's collapse check
- confidence: sure

## A full-width banner makes a row-flow grid hit-test vertically
- where: src/react/dnd/useDropIntentTarget.ts:134 (flowAxis)
- scenario: Use a CSS grid with two columns and default row auto-flow. The first pane spans both columns as a banner, and the next two panes share row two. The first pair stacks vertically, so the hook infers y. In row two, both panes have the same y midpoint, and moving between them at a fixed y never finds the seam between them.
- evidence: read
- severity: medium
- size: function
- cause: the first pair of measured children overrides the CSS grid's flow axis
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
